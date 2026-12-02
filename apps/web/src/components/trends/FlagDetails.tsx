import { useEffect, useRef } from 'react'

import type { IndicatorField, TrendCheckin } from '../../api/trends'
import { formatUtc, missionDay, shortDate } from '../../lib/format'
import { formatUsual, formatValue, indicator, INDICATORS, REVIEW_WORDS } from '../../lib/indicators'
import { Icon, ProvenanceBadge, ReviewLabel } from '../../ui'

const MIN_HISTORY = 7

const NEXT_STEP = {
  worth_reviewing:
    'Keep an eye on this over your next few check-ins. If it continues, consider mentioning it to your crew medical officer.',
  within_baseline: 'Nothing to do. This check-in is within your usual pattern.',
  insufficient_data: 'Keep checking in. Pulsar compares you with yourself once there is enough history.',
} as const

function leftOutReason(field: IndicatorField, status: string, n: number): string {
  const name = indicator(field).name
  if (status === 'not_recorded') return `${name} was not recorded in this check-in, so it was not compared.`
  return `${name} has only ${n} recorded values in the window (${MIN_HISTORY} needed), so it was left out.`
}

/** Side panel: the review of one check-in, in plain words. Decision support, not a diagnosis. */
export function FlagDetails({
  checkin,
  index,
  missionStart,
  modelVersion,
  onClose,
}: {
  checkin: TrendCheckin
  /** Position in the profile's history (0 = first check-in). */
  index: number
  missionStart: string
  modelVersion: string
  onClose: () => void
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [checkin.id])

  const { review } = checkin
  const leftOut = (Object.entries(review.indicators) as [IndicatorField, NonNullable<(typeof review.indicators)[IndicatorField]>][])
    .filter(([, ind]) => ind.status !== 'used')
  const window = review.window

  return (
    <aside className="p-panel" aria-labelledby="flag-details-title">
      <div className="p-panel__head">
        <h2 id="flag-details-title" ref={headingRef} tabIndex={-1} className="p-panel__title">
          Check-in details
        </h2>
        <button type="button" className="p-icon-button" onClick={onClose} aria-label="Close check-in details">
          <Icon name="x" size={20} />
        </button>
      </div>

      <div className="p-stack p-stack--tight">
        <div className="p-row">
          <ReviewLabel label={review.label} />
          <ProvenanceBadge source={checkin.source} isSimulated={checkin.is_simulated} />
        </div>
        <dl className="p-dl p-caption">
          <dt>Recorded</dt>
          <dd>{formatUtc(checkin.recorded_at)}</dd>
          <dt>Mission day</dt>
          <dd>{missionDay(checkin.recorded_at, missionStart)}</dd>
          <dt>Check-in</dt>
          <dd>
            #{index + 1} in your history
          </dd>
        </dl>
        <p className="p-text p-body-sm">
          <span className="p-strong">{REVIEW_WORDS[review.label]}.</span> {review.explanation}
        </p>
      </div>

      {review.contributing_changes.length > 0 && (
        <section className="p-panel__section" aria-labelledby="fd-changes">
          <h3 id="fd-changes" className="p-micro-cap p-secondary">
            What changed
          </h3>
          <ul className="p-list p-list--rules">
            {review.contributing_changes.map((c) => (
              <li key={c.feature} className="p-body-sm">
                <span className="p-strong">{indicator(c.feature).name}</span>
                <br />
                <span className="p-num">
                  {c.basis === 'this_checkin' ? 'This check-in' : 'Average of this and the 2 check-ins before it'}:{' '}
                  {formatValue(c.feature, c.observed)}, your usual {formatUsual(c.feature, c.baseline)}
                </span>
                <br />
                <span className="p-caption p-muted">
                  {c.basis === 'this_checkin'
                    ? 'Triggered by this check-in alone.'
                    : 'Triggered by the last-3 check-in average, a short-term trend.'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="p-panel__section" aria-labelledby="fd-compared">
        <h3 id="fd-compared" className="p-micro-cap p-secondary">
          This check-in vs your usual
        </h3>
        <dl className="p-dl p-body-sm">
          {INDICATORS.map((meta) => {
            const ind = review.indicators[meta.field]
            const value = checkin[meta.field]
            return [
              <dt key={`${meta.field}-t`}>{meta.short}</dt>,
              <dd key={`${meta.field}-d`}>
                {value === null ? <span className="p-value--missing">missing</span> : formatValue(meta.field, value)}
                {ind?.status === 'used' && ind.baseline !== null && (
                  <span className="p-muted"> · usual {formatUsual(meta.field, ind.baseline)}</span>
                )}
              </dd>,
            ]
          })}
        </dl>
        {leftOut.length > 0 && (
          <ul className="p-list p-caption p-muted">
            {leftOut.map(([field, ind]) => (
              <li key={field}>{leftOutReason(field, ind.status, ind.values_in_window)}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="p-panel__section" aria-labelledby="fd-window">
        <h3 id="fd-window" className="p-micro-cap p-secondary">
          Baseline window
        </h3>
        {window.length === 0 ? (
          <p className="p-text p-caption p-muted">No earlier check-ins yet.</p>
        ) : (
          <>
            <p className="p-text p-caption">
              Your usual is the median of the {window.length} check-in{window.length === 1 ? '' : 's'} before this one,{' '}
              <span className="p-num">
                {shortDate(window[0].recorded_at)} to {shortDate(window[window.length - 1].recorded_at)}
              </span>{' '}
              (UTC).
              {review.label === 'insufficient_data' && window.length < MIN_HISTORY &&
                ` A comparison needs ${MIN_HISTORY} earlier check-ins.`}
            </p>
            <details>
              <summary className="p-caption p-link">Show the {window.length} dates</summary>
              <ol className="p-list p-caption p-num" style={{ marginTop: 'var(--space-xs)' }}>
                {window.map((w) => (
                  <li key={w.id}>{formatUtc(w.recorded_at)}</li>
                ))}
              </ol>
            </details>
          </>
        )}
      </section>

      <section className="p-panel__section" aria-labelledby="fd-next">
        <h3 id="fd-next" className="p-micro-cap p-secondary">
          Next step
        </h3>
        <p className="p-text p-body-sm">{NEXT_STEP[review.label]}</p>
      </section>

      <p className="p-text p-caption p-muted">
        Model <span className="p-num">{modelVersion}</span>. Decision support, not a diagnosis: this compares you only
        with your own history and is not validated on astronaut medical data.
      </p>
    </aside>
  )
}

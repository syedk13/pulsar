import type { SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

import { getMissionContext } from '../api/missionContext'
import { getTrends, type TrendsResponse } from '../api/trends'
import { MOOD_LABELS } from '../checkin/validation'
import { listCheckins } from '../data/checkins'
import { ago, formatUtc, missionDay, shortDate, utcDate } from '../lib/format'
import { formatUsual, INDICATORS, REVIEW_WORDS } from '../lib/indicators'
import { href } from '../lib/route'
import type { CrewProfile, HealthCheckin } from '../lib/types'
import { type AsyncState, useAsync } from '../lib/useAsync'
import { Band, LinkButton, Notice, ProvenanceBadge, Readout, ReviewLabel, TextLink } from '../ui'
import { labelWords } from '../lib/environment'

/** Re-render every 30 s so the UTC clock and "x min ago" stay current. */
function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

export function OverviewPage({ client, profile }: { client: SupabaseClient; profile: CrewProfile }) {
  const now = useNow()
  const [latest, reloadLatest] = useAsync(() => listCheckins(client, profile.id, 1), [client, profile.id])
  const [trends, reloadTrends] = useAsync((s) => getTrends(client, profile.id, s), [client, profile.id])
  const [context, reloadContext] = useAsync((s) => getMissionContext(client, s), [client])

  const mission = trends.status === 'ready' ? trends.data.mission : null
  const day = mission ? missionDay(now, mission.start) : null
  const eyebrow = [profile.display_name, profile.profile_code, profile.mission_label].filter(Boolean).join(' · ')

  return (
    <>
      <Band eyebrow={eyebrow} title="Mission overview" headingLevel={1}>
        <div className="p-readout-grid">
          <Readout
            label="Time (UTC)"
            value={now.toISOString().slice(11, 16)}
            unit="UTC"
            size="md"
            note={formatUtc(now.toISOString())}
          />
          <Readout
            label="Mission day"
            value={day}
            size="md"
            note={
              mission
                ? day !== null && day > mission.days
                  ? `The ${mission.days}-day simulated mission ended ${shortDate(
                      new Date(new Date(mission.start).getTime() + mission.days * 86_400_000 - 1).toISOString(),
                    )}`
                  : `of ${mission.days} (simulated mission)`
                : trends.status === 'loading'
                  ? 'Loading…'
                  : 'Mission dates unavailable'
            }
          />
        </div>
        <TodayStatus latest={latest} now={now} retry={reloadLatest} />
      </Band>

      <Band title="Latest check-in" size="md" tone="soft">
        <LatestValues latest={latest} trends={trends} now={now} />
        <LatestReview trends={trends} retry={reloadTrends} />
      </Band>

      <Band title="Mission context" size="md">
        <p className="p-text p-secondary">
          Station and space weather readings, shown on their own. They describe the environment, not you, and are
          not part of your health review.
        </p>
        {context.status === 'loading' && <p className="p-text p-caption p-muted">Loading mission context…</p>}
        {context.status === 'error' && (
          <Notice tone="alert" action={<LinkButton onClick={reloadContext}>Retry</LinkButton>}>
            {context.message}
          </Notice>
        )}
        {context.status === 'ready' && (
          <div className="p-stack p-stack--tight">
            <EnvironmentFreshness series={context.data.series} now={now} />
            <EnvironmentSummary labels={context.data.labels} />
          </div>
        )}
        <div>
          <TextLink href={href('context')}>Open mission context</TextLink>
        </div>
      </Band>
    </>
  )
}

function TodayStatus({
  latest,
  now,
  retry,
}: {
  latest: AsyncState<HealthCheckin[]>
  now: Date
  retry: () => void
}) {
  if (latest.status === 'loading') return <p className="p-text p-caption p-muted">Loading your check-ins…</p>
  if (latest.status === 'error') {
    return (
      <Notice tone="alert" action={<LinkButton onClick={retry}>Retry</LinkButton>}>
        {latest.message}
      </Notice>
    )
  }
  const last = latest.data[0]
  const doneToday = last && utcDate(last.recorded_at) === utcDate(now)
  return doneToday ? (
    <Notice tone="success" title="Today's check-in is done" action={<TextLink href={href('checkin')}>View</TextLink>}>
      Saved at <span className="p-num">{formatUtc(last.recorded_at)}</span>.
    </Notice>
  ) : (
    <Notice
      title="Today's check-in is not done yet"
      action={<TextLink href={href('checkin')}>Check in now</TextLink>}
    >
      {last ? (
        <>
          Your last check-in was <span className="p-num">{formatUtc(last.recorded_at)}</span> ({ago(last.recorded_at, now)}).
        </>
      ) : (
        'You have no check-ins yet.'
      )}
    </Notice>
  )
}

function LatestValues({
  latest,
  trends,
  now,
}: {
  latest: AsyncState<HealthCheckin[]>
  trends: AsyncState<TrendsResponse>
  now: Date
}) {
  if (latest.status !== 'ready') return null
  const row = latest.data[0]
  if (!row) return <p className="p-text p-secondary">No check-ins yet.</p>
  const review =
    trends.status === 'ready'
      ? trends.data.checkins.find((c) => c.id === row.id || c.recorded_at === row.recorded_at)?.review
      : undefined
  return (
    <div className="p-stack p-stack--tight">
      <p className="p-text p-caption p-muted">
        Recorded <span className="p-num">{formatUtc(row.recorded_at)}</span> ({ago(row.recorded_at, now)})
      </p>
      <div className="p-readout-grid">
        {INDICATORS.map((ind) => {
          const value = row[ind.field]
          const usual = review?.indicators[ind.field]
          return (
            <div key={ind.field} className="p-stack p-stack--tight">
              <Readout
                label={ind.name}
                value={value}
                unit={ind.unit || undefined}
                size="md"
                baseline={usual?.status === 'used' && usual.baseline !== null ? formatUsual(ind.field, usual.baseline).replace(` ${ind.unit}`, '') : undefined}
                note={
                  value === null
                    ? 'missing'
                    : ind.field === 'mood_rating'
                      ? MOOD_LABELS[value]
                      : undefined
                }
              />
              <div>
                <ProvenanceBadge source={row.source} isSimulated={row.is_simulated} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function LatestReview({
  trends,
  retry,
}: {
  trends: AsyncState<TrendsResponse>
  retry: () => void
}) {
  if (trends.status === 'loading') return <p className="p-text p-caption p-muted">Loading your latest review…</p>
  if (trends.status === 'error') {
    return (
      <Notice tone="alert" title="Review unavailable" action={<LinkButton onClick={retry}>Retry</LinkButton>}>
        {trends.message}
      </Notice>
    )
  }
  const last = trends.data.checkins.at(-1)
  if (!last) return null
  const { review } = last
  return (
    <div className="p-stack p-stack--tight">
      <div className="p-row">
        <span className="p-micro-cap p-secondary">Latest review</span>
        <ReviewLabel label={review.label} />
      </div>
      <p className="p-text">
        <span className="p-strong">{REVIEW_WORDS[review.label]}.</span> {review.explanation}
      </p>
      <div>
        <TextLink href={href('trends', last.id)}>See this check-in in Health trends</TextLink>
      </div>
    </div>
  )
}

function EnvironmentFreshness({
  series,
  now,
}: {
  series: { title: string; latest_at: string | null; is_stale: boolean }[]
  now: Date
}) {
  const latest = series
    .map((s) => s.latest_at)
    .filter((t): t is string => t !== null)
    .sort()
    .at(-1)
  const stale = series.some((s) => s.is_stale)
  return (
    <p className="p-text">
      {latest ? (
        <>
          Last reading <span className="p-num">{formatUtc(latest)}</span> ({ago(latest, now)}).{' '}
        </>
      ) : (
        'No readings yet. '
      )}
      <span className={`p-badge ${stale ? 'p-badge--pending' : 'p-badge--nominal'}`}>{stale ? 'Stale' : 'Fresh'}</span>
    </p>
  )
}

function EnvironmentSummary({ labels }: { labels: { label: string; start: string; active: boolean; source: string }[] }) {
  const active = labels.filter((l) => l.active)
  const recent = labels.slice(-3).reverse()
  return (
    <div className="p-stack p-stack--tight">
      <p className="p-text">
        {active.length === 0
          ? 'No environment limit labels apply at the latest reading.'
          : `At the latest reading: ${active.map((l) => labelWords(l.label)).join(', ')}.`}
      </p>
      {recent.length > 0 && (
        <ul className="p-list">
          {recent.map((l) => (
            <li key={`${l.label}-${l.start}`}>
              <span className="p-strong">{labelWords(l.label)}</span>{' '}
              <span className="p-num p-muted">from {formatUtc(l.start)}</span>{' '}
              <span className="p-muted">· {l.source}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

import type { SupabaseClient } from '@supabase/supabase-js'

import { getTrends, type TrendCheckin, type TrendsResponse } from '../api/trends'
import { FlagDetails } from '../components/trends/FlagDetails'
import { type DayRow, IndicatorChart } from '../components/trends/IndicatorChart'
import { TrendsLegend } from '../components/trends/Legend'
import { DAY, utcDay, weeklyTicks } from '../lib/chartTheme'
import { formatUtc, missionDay } from '../lib/format'
import { INDICATORS, REVIEW_WORDS } from '../lib/indicators'
import { href } from '../lib/route'
import type { CrewProfile } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import { Band, LinkButton, Notice } from '../ui'

const MIN_HISTORY = 7

function dayRows(checkins: TrendCheckin[]): { rows: DayRow[]; domain: [number, number] } {
  const first = utcDay(new Date(checkins[0].recorded_at).getTime())
  const last = utcDay(new Date(checkins[checkins.length - 1].recorded_at).getTime())
  const byDay = new Map(checkins.map((c) => [utcDay(new Date(c.recorded_at).getTime()), c]))
  const rows: DayRow[] = []
  for (let t = first; t <= last; t += DAY) rows.push({ t: t + 7 * 3_600_000, checkin: byDay.get(t) ?? null })
  return { rows, domain: [first, last + DAY] }
}

function select(id: string | null) {
  window.location.hash = href('trends', id)
}

export function TrendsPage({
  client,
  profile,
  selectedId,
}: {
  client: SupabaseClient
  profile: CrewProfile
  selectedId: string | null
}) {
  const [state, reload] = useAsync((s) => getTrends(client, profile.id, s), [client, profile.id])
  const eyebrow = [profile.display_name, profile.profile_code, profile.mission_label].filter(Boolean).join(' · ')

  return (
    <Band eyebrow={eyebrow} title="Health trends" headingLevel={1}>
      {state.status === 'loading' && <p className="p-text p-caption p-muted">Loading your trends…</p>}
      {state.status === 'error' && (
        <Notice tone="alert" action={<LinkButton onClick={reload}>Retry</LinkButton>}>
          {state.message}
        </Notice>
      )}
      {state.status === 'ready' && <Trends data={state.data} selectedId={selectedId} />}
    </Band>
  )
}

function Trends({ data, selectedId }: { data: TrendsResponse; selectedId: string | null }) {
  const { checkins } = data
  if (checkins.length === 0) {
    return (
      <Notice title="No check-ins yet">
        Your trends appear after your first check-ins. <a href={href('checkin')}>Go to the daily check-in</a>.
      </Notice>
    )
  }
  const { rows, domain } = dayRows(checkins)
  const ticks = weeklyTicks(domain[0], domain[1])
  const flagged = checkins.filter((c) => c.review.label === 'worth_reviewing')
  const collecting = checkins.every((c) => c.review.label === 'insufficient_data')
  const selectedIndex = checkins.findIndex((c) => c.id === selectedId)
  const selected = selectedIndex >= 0 ? checkins[selectedIndex] : null

  return (
    <div className="p-stack">
      <p className="p-text p-secondary">
        Each chart compares you only with your own history. The shaded band is your usual: the median of your last 14
        earlier check-ins plus or minus normal day-to-day variation. Select a point or a check-in below to see how it was
        reviewed.
      </p>
      {collecting && (
        <Notice title="Collecting baseline">
          Pulsar needs {MIN_HISTORY} earlier check-ins before it can compare a check-in with your usual. You have{' '}
          {checkins.length} so far.
        </Notice>
      )}
      <TrendsLegend />

      <div className="p-trends">
        <div className="p-trends__charts">
          {INDICATORS.map((meta) => (
            <IndicatorChart
              key={meta.field}
              meta={meta}
              rows={rows}
              domain={domain}
              ticks={ticks}
              missionStart={data.mission.start}
              selectedId={selected?.id ?? null}
              onSelect={select}
            />
          ))}

          <section className="p-stack p-stack--tight" aria-labelledby="flagged-title">
            <h2 id="flagged-title" className="p-micro-cap p-secondary" style={{ margin: 0 }}>
              Check-ins worth reviewing ({flagged.length})
            </h2>
            {flagged.length === 0 ? (
              <p className="p-text p-caption p-muted">None so far.</p>
            ) : (
              <ul className="p-flag-list">
                {flagged.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="p-flag-button"
                      aria-pressed={c.id === selected?.id}
                      onClick={() => select(c.id)}
                    >
                      Day {missionDay(c.recorded_at, data.mission.start)} · {formatUtc(c.recorded_at).slice(0, 10)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <label className="p-field" style={{ maxWidth: 460 }}>
              <span className="p-field__label p-micro-cap">Any check-in</span>
              <select
                className="p-input p-select"
                value={selected?.id ?? ''}
                onChange={(e) => select(e.target.value || null)}
              >
                <option value="">Choose a check-in…</option>
                {[...checkins].reverse().map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatUtc(c.recorded_at)} · {REVIEW_WORDS[c.review.label]}
                  </option>
                ))}
              </select>
            </label>
          </section>
        </div>

        <div className="p-trends__panel">
          {selected ? (
            <FlagDetails
              checkin={selected}
              index={selectedIndex}
              missionStart={data.mission.start}
              modelVersion={data.model_version}
              onClose={() => select(null)}
            />
          ) : (
            <div className="p-panel p-panel--empty">
              <p className="p-text p-caption p-muted">
                Select a point on a chart, a check-in worth reviewing, or any check-in to see its review here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

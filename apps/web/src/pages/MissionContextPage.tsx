import type { SupabaseClient } from '@supabase/supabase-js'

import { getMissionContext, type ContextSeries, type MissionContextResponse } from '../api/missionContext'
import { ContextChart } from '../components/context/ContextChart'
import { DAY, utcDay, weeklyTicks } from '../lib/chartTheme'
import { eventWords, labelWords } from '../lib/environment'
import { ago, formatUtc, num } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { Band, LinkButton, Notice } from '../ui'

/**
 * Mission context: station and space weather readings with official environment limits.
 * Kept apart from crew health on purpose: nothing here describes a person or explains a
 * health review.
 */
export function MissionContextPage({ client }: { client: SupabaseClient }) {
  const [state, reload] = useAsync((s) => getMissionContext(client, s), [client])
  return (
    <Band eyebrow="Environment context · not personal data" title="Mission context" headingLevel={1}>
      {state.status === 'loading' && (
        <p className="p-text p-caption p-muted">Loading mission context… The first load can take a few seconds.</p>
      )}
      {state.status === 'error' && (
        <Notice tone="alert" action={<LinkButton onClick={reload}>Retry</LinkButton>}>
          {state.message}
        </Notice>
      )}
      {state.status === 'ready' && <Context data={state.data} />}
    </Band>
  )
}

function Context({ data }: { data: MissionContextResponse }) {
  const now = new Date()
  const times = data.series.flatMap((s) => (s.points.length ? [s.points[0].t, s.points[s.points.length - 1].t] : []))
  const start = times.length ? utcDay(Math.min(...times.map((t) => new Date(t).getTime()))) : utcDay(now.getTime())
  const end = times.length ? Math.max(...times.map((t) => new Date(t).getTime())) + 3_600_000 : now.getTime()
  const domain: [number, number] = [start, Math.ceil(end / DAY) * DAY]
  const ticks = weeklyTicks(domain[0], domain[1])

  return (
    <div className="p-stack">
      <Notice title="Context only">{data.note}</Notice>

      <div className="p-context-grid">
        {data.series.map((s) => (
          <div key={s.measurement_type} className="p-stack p-stack--tight">
            <ContextChart series={s} events={data.events} domain={domain} ticks={ticks} />
            <SeriesMeta series={s} now={now} />
          </div>
        ))}
      </div>

      <section className="p-stack p-stack--tight" aria-labelledby="env-labels">
        <h2 id="env-labels" className="p-band__title p-band__title--md">
          Environment labels
        </h2>
        <p className="p-text p-caption p-muted">
          Computed from the readings above against official environment limits. They apply to the station or space
          weather, never to a crew member.
        </p>
        {data.labels.length === 0 ? (
          <p className="p-text p-secondary">No environment limit labels in this period.</p>
        ) : (
          <div className="p-table-scroll">
            <table className="p-table p-table--wide">
              <thead>
                <tr>
                  <th scope="col">Label</th>
                  <th scope="col">Period (UTC)</th>
                  <th scope="col">Peak</th>
                  <th scope="col">Rule and source</th>
                  <th scope="col">Data</th>
                </tr>
              </thead>
              <tbody>
                {data.labels.map((l) => (
                  <tr key={`${l.label}-${l.start}`}>
                    <td>
                      <span className="p-strong">{labelWords(l.label)}</span>
                      <br />
                      <span className="p-caption p-muted">{l.label}</span>
                    </td>
                    <td className="p-table__time">
                      {formatUtc(l.start)}
                      <br />
                      to {formatUtc(l.end)}
                    </td>
                    <td>
                      {num(l.peak, 2)} <span className="p-muted">{l.unit}</span>
                    </td>
                    <td>
                      {l.rule}
                      <br />
                      <span className="p-caption p-muted">{l.source}</span>
                    </td>
                    <td>
                      <span className={`p-badge ${l.is_simulated ? 'p-badge--pending' : 'p-badge--source'}`}>
                        {l.is_simulated ? 'Simulated' : 'Measured'}
                      </span>
                      {l.active && <span className="p-badge p-badge--nominal">Active</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="p-stack p-stack--tight" aria-labelledby="env-events">
        <h2 id="env-events" className="p-band__title p-band__title--md">
          Events
        </h2>
        {data.events.length === 0 ? (
          <p className="p-text p-secondary">No events recorded.</p>
        ) : (
          <ul className="p-list p-list--rules">
            {data.events.map((e) => (
              <li key={`${e.event_type}-${e.start_time}`} className="p-row">
                <span className="p-strong">{eventWords(e.event_type, e.level)}</span>
                <span className="p-num p-caption">
                  {formatUtc(e.start_time)}
                  {e.end_time ? ` to ${formatUtc(e.end_time)}` : ''}
                </span>
                <span className="p-caption p-muted">Source: {e.source}</span>
                <span className={`p-badge ${e.is_simulated ? 'p-badge--pending' : 'p-badge--source'}`}>
                  {e.is_simulated ? 'Simulated' : 'Measured'}
                </span>
                {e.link && (
                  <a href={e.link} className="p-caption" target="_blank" rel="noreferrer">
                    Source record
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function SeriesMeta({ series, now }: { series: ContextSeries; now: Date }) {
  return (
    <div className="p-stack p-stack--tight">
      <div className="p-row">
        <span className={`p-badge ${series.is_simulated ? 'p-badge--pending' : 'p-badge--source'}`}>
          {series.is_simulated ? 'Simulated · synthetic' : 'Measured'}
        </span>
        <span className={`p-badge ${series.is_stale ? 'p-badge--pending' : 'p-badge--nominal'}`}>
          {series.is_stale ? 'Stale' : 'Fresh'}
        </span>
      </div>
      <p className="p-text p-caption">{series.note}</p>
      <p className="p-text p-caption p-muted">
        Source: {series.source} · {series.instrument} · {series.location_context}
        <br />
        {series.latest_at ? (
          <>
            Last reading <span className="p-num">{formatUtc(series.latest_at)}</span> ({ago(series.latest_at, now)})
            {series.latest_value !== null && (
              <>
                : <span className="p-num">{num(series.latest_value, 3)}</span> {series.unit}
              </>
            )}
            .{series.stale_reason ? ` ${series.stale_reason}` : ''}
          </>
        ) : (
          'No readings yet.'
        )}
      </p>
      {series.reference_lines.length > 0 && (
        <p className="p-text p-caption p-muted">
          Reference lines:{' '}
          {series.reference_lines.map((r) => `${r.label} ${num(r.value, 2)} ${series.unit} (${r.source})`).join('; ')}.
        </p>
      )}
    </div>
  )
}

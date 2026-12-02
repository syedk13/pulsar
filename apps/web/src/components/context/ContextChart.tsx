import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { ContextSeries, MissionEvent } from '../../api/missionContext'
import { chartTheme, tickDate } from '../../lib/chartTheme'
import { formatUtc, num } from '../../lib/format'

interface Row {
  t: number
  mean: number | null
  max: number | null
}

/** How each series is drawn. Proton flux uses the hourly max on a log axis (storm levels are
 * defined on 5-minute values); the others use the hourly mean. */
const DRAW: Record<
  string,
  { key: 'mean' | 'max'; log?: boolean; domain?: [number, number]; stat: string; inlineLabels?: boolean }
> = {
  dose_equivalent_rate: { key: 'mean', stat: 'hourly mean' },
  ppco2: { key: 'mean', domain: [1, 4.5], stat: 'hourly mean' },
  acceleration_quasi_steady: { key: 'mean', stat: 'hourly mean' },
  proton_flux_ge10mev: { key: 'max', log: true, domain: [0.1, 1000], stat: 'hourly max', inlineLabels: true },
}

const EVENT_SERIES: Record<string, string> = { S_SCALE: 'proton_flux_ge10mev', CO2_EXCURSION: 'ppco2' }

export function ContextChart({
  series,
  events,
  domain,
  ticks,
}: {
  series: ContextSeries
  events: MissionEvent[]
  domain: [number, number]
  ticks: number[]
}) {
  const theme = chartTheme()
  const draw = DRAW[series.measurement_type] ?? { key: 'mean', stat: 'hourly mean' }
  const data: Row[] = series.points.map((p) => ({
    t: new Date(p.t).getTime(),
    mean: p.mean,
    // Log axes cannot show values <= 0; those hours stay a gap rather than being invented.
    max: draw.log && p.max !== null && p.max <= 0 ? null : p.max,
  }))
  const spans = events.filter((e) => EVENT_SERIES[e.event_type] === series.measurement_type)
  const lines = series.reference_lines.filter(
    (r) => !draw.domain || (r.value >= draw.domain[0] && r.value <= draw.domain[1]),
  )
  const titleId = `ctx-${series.measurement_type}`

  return (
    <figure className="p-chart" aria-labelledby={titleId}>
      <div className="p-chart__head">
        <h3 id={titleId} className="p-chart__title">
          {series.title} <span className="p-muted">({series.unit})</span>
        </h3>
        <span className="p-caption p-muted">{draw.stat}</span>
      </div>
      <div className="p-chart__plot">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -6 }}>
            <CartesianGrid stroke={theme.grid} vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={domain}
              ticks={ticks}
              tickFormatter={tickDate}
              stroke={theme.grid}
              tick={{ fill: theme.axis, fontSize: 12, fontFamily: theme.font }}
              tickLine={false}
            />
            <YAxis
              scale={draw.log ? 'log' : 'auto'}
              domain={draw.domain ?? ['auto', 'auto']}
              allowDataOverflow={!!draw.domain}
              ticks={draw.log ? [0.1, 1, 10, 100, 1000] : undefined}
              tickFormatter={(v: number) => num(v, 2)}
              stroke={theme.grid}
              tick={{ fill: theme.axis, fontSize: 12, fontFamily: theme.font }}
              tickLine={false}
              width={50}
            />
            {spans.map((e) => (
              <ReferenceArea
                key={`${e.event_type}-${e.start_time}`}
                x1={new Date(e.start_time).getTime()}
                x2={new Date(e.end_time ?? e.start_time).getTime()}
                fill={theme.band}
                fillOpacity={1}
                ifOverflow="hidden"
              />
            ))}
            {lines.map((r, i) => (
              <ReferenceLine
                key={r.label}
                y={r.value}
                stroke={theme.strong}
                strokeDasharray={i === 0 ? undefined : '4 3'}
                strokeWidth={1}
                label={
                  draw.inlineLabels
                    ? {
                        value: `${r.label} ${num(r.value, 2)}`,
                        position: 'insideTopRight',
                        fill: theme.muted,
                        fontSize: 11,
                        fontFamily: theme.font,
                      }
                    : undefined
                }
              />
            ))}
            <Line
              dataKey={draw.key}
              stroke={theme.line}
              strokeWidth={1}
              dot={false}
              activeDot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Tooltip
              cursor={{ stroke: theme.grid }}
              wrapperStyle={{ outline: 'none' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as Row | undefined) : undefined
                if (!p) return null
                return (
                  <div className="p-tooltip">
                    <div>{formatUtc(new Date(p.t).toISOString())} (hour)</div>
                    {p.mean === null ? (
                      <div className="p-value--missing">no readings</div>
                    ) : (
                      <div className="p-strong">
                        mean {num(p.mean, 3)} · max {num(p.max ?? p.mean, 3)} {series.unit}
                      </div>
                    )}
                  </div>
                )
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {!draw.inlineLabels && lines.length > 0 && (
        <ul className="p-legend p-caption" aria-label={`${series.title} reference lines`}>
          {lines.map((r, i) => (
            <li key={r.label}>
              <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true" focusable="false">
                <line x1="0" y1="5" x2="22" y2="5" stroke={theme.strong} strokeDasharray={i === 0 ? undefined : '4 3'} />
              </svg>
              {r.label} {num(r.value, 2)} {series.unit}
            </li>
          ))}
          {spans.length > 0 && (
            <li>
              <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true" focusable="false">
                <rect x="0" y="0" width="22" height="10" fill={theme.band} />
              </svg>
              Event period
            </li>
          )}
        </ul>
      )}
    </figure>
  )
}

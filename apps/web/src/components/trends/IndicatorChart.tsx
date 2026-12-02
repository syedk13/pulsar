import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import type { IndicatorField, TrendCheckin } from '../../api/trends'
import { chartTheme, tickDate } from '../../lib/chartTheme'
import { formatUtc, missionDay, num } from '../../lib/format'
import { formatUsual, formatValue, type IndicatorMeta, REVIEW_WORDS } from '../../lib/indicators'

/** One row per UTC day of the timeline. Days without a check-in keep null values (a gap). */
export interface DayRow {
  t: number
  checkin: TrendCheckin | null
}

interface Point {
  t: number
  value: number | null
  band: [number, number] | null
  checkin: TrendCheckin | null
  /** This indicator is named in the check-in's worth-reviewing result. */
  flagged: boolean
}

function points(rows: DayRow[], field: IndicatorField): Point[] {
  return rows.map(({ t, checkin }) => {
    const ind = checkin?.review.indicators[field]
    const band =
      ind?.status === 'used' && ind.usual_low !== null && ind.usual_high !== null
        ? ([ind.usual_low, ind.usual_high] as [number, number])
        : null
    return {
      t: checkin ? new Date(checkin.recorded_at).getTime() : t,
      value: checkin ? checkin[field] : null,
      band,
      checkin,
      flagged:
        !!checkin &&
        checkin.review.label === 'worth_reviewing' &&
        checkin.review.contributing_changes.some((c) => c.feature === field),
    }
  })
}

export function IndicatorChart({
  meta,
  rows,
  domain,
  ticks,
  missionStart,
  selectedId,
  onSelect,
}: {
  meta: IndicatorMeta
  rows: DayRow[]
  domain: [number, number]
  ticks: number[]
  missionStart: string
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const theme = chartTheme()
  const data = points(rows, meta.field)
  const selected = data.find((p) => p.checkin?.id === selectedId)
  const recorded = data.filter((p) => p.value !== null).length
  const flagged = data.filter((p) => p.flagged).length
  const hasBand = data.some((p) => p.band)
  const titleId = `chart-${meta.field}`

  return (
    <figure className="p-chart" aria-labelledby={titleId}>
      <div className="p-chart__head">
        <h3 id={titleId} className="p-chart__title">
          {meta.name}
          {meta.unit && <span className="p-muted"> ({meta.unit})</span>}
        </h3>
        <span className="p-caption p-muted p-num">
          {recorded} check-ins · {flagged} worth reviewing
        </span>
      </div>
      <div className="p-chart__plot">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -12 }}>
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
              domain={meta.domain}
              allowDataOverflow
              ticks={meta.field === 'mood_rating' ? [1, 2, 3, 4, 5] : undefined}
              stroke={theme.grid}
              tick={{ fill: theme.axis, fontSize: 12, fontFamily: theme.font }}
              tickLine={false}
              width={44}
            />
            <Area
              dataKey="band"
              stroke="none"
              fill={theme.band}
              fillOpacity={1}
              isAnimationActive={false}
              activeDot={false}
              connectNulls={false}
              name="Your usual"
            />
            {selected && <ReferenceLine x={selected.t} stroke={theme.strong} strokeDasharray="4 3" />}
            <Line
              dataKey="value"
              stroke={theme.line}
              strokeWidth={1.5}
              connectNulls={false}
              isAnimationActive={false}
              activeDot={false}
              dot={(props) => <PointDot key={`d-${props.index}`} {...props} theme={theme} onSelect={onSelect} selectedId={selectedId} />}
            />
            <Tooltip
              cursor={{ stroke: theme.grid }}
              wrapperStyle={{ outline: 'none' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as Point | undefined) : undefined
                if (!p) return null
                return (
                  <div className="p-tooltip">
                    {p.checkin ? (
                      <>
                        <div>
                          {formatUtc(p.checkin.recorded_at)} · Day {missionDay(p.checkin.recorded_at, missionStart)}
                        </div>
                        <div className="p-strong">
                          {p.value === null ? <span className="p-value--missing">missing</span> : formatValue(meta.field, p.value)}
                        </div>
                        {p.band && (
                          <div className="p-muted">
                            Your usual {formatUsual(meta.field, (p.band[0] + p.band[1]) / 2)} (range {num(p.band[0], 1)}–
                            {num(p.band[1], 1)})
                          </div>
                        )}
                        <div className="p-muted">
                          {p.checkin.is_simulated || p.checkin.source === 'synthetic'
                            ? 'Simulated · synthetic'
                            : p.checkin.source === 'wearable'
                              ? 'Wearable'
                              : 'Self-reported'}{' '}
                          · {REVIEW_WORDS[p.checkin.review.label]}
                        </div>
                      </>
                    ) : (
                      <div>{tickDate(p.t)}: no check-in</div>
                    )}
                  </div>
                )
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {!hasBand && (
        <figcaption className="p-caption p-muted">
          Collecting baseline: the shaded “your usual” band appears once there are 7 earlier check-ins with a{' '}
          {meta.name.toLowerCase()} value.
        </figcaption>
      )}
    </figure>
  )
}

function PointDot(props: {
  cx?: number
  cy?: number
  payload?: Point
  theme: ReturnType<typeof chartTheme>
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const { cx, cy, payload, theme, selectedId, onSelect } = props
  if (cx == null || cy == null || !payload?.checkin || payload.value === null) return <g />
  const c = payload.checkin
  const simulated = c.is_simulated || c.source === 'synthetic'
  const selected = c.id === selectedId
  return (
    <g onClick={() => onSelect(c.id)} style={{ cursor: 'pointer' }} aria-hidden="true">
      <circle cx={cx} cy={cy} r={10} fill="transparent" />
      {payload.flagged && <circle cx={cx} cy={cy} r={7.5} fill="none" stroke={theme.strong} strokeWidth={1.5} />}
      {selected && <rect x={cx - 9} y={cy - 9} width={18} height={18} fill="none" stroke={theme.strong} strokeWidth={1} />}
      <circle
        cx={cx}
        cy={cy}
        r={3.5}
        fill={simulated ? theme.page : theme.line}
        stroke={theme.line}
        strokeWidth={simulated ? 1.5 : 0}
      />
    </g>
  )
}

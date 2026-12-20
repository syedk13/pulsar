import type { ReactNode } from 'react'

import { MOOD_LABELS } from '../checkin/validation'
import { formatUtc } from '../lib/format'
import type { HealthCheckin } from '../lib/types'
import { ProvenanceBadge } from './ProvenanceBadge'
import { Value } from './Value'

export type CheckinRow = Pick<
  HealthCheckin,
  'id' | 'recorded_at' | 'sleep_duration_hours' | 'resting_heart_rate' | 'mood_rating' | 'source' | 'is_simulated'
>

/**
 * Recent check-ins. The just-saved row gets a soft fill and a 2px left border (no shadow).
 * Pass `review` to add a Review column (stored review label, or "Review pending" + Retry).
 */
export function CheckinTable({
  rows,
  highlightId = null,
  loading = false,
  emptyText = 'No check-ins yet.',
  review,
}: {
  rows: CheckinRow[]
  highlightId?: string | null
  loading?: boolean
  emptyText?: string
  review?: (row: CheckinRow) => ReactNode
}) {
  if (!loading && rows.length === 0) {
    return <p className="p-table__empty p-body-sm">{emptyText}</p>
  }
  return (
    <div className="p-table-scroll">
      <table className="p-table" aria-busy={loading}>
        <thead>
          <tr>
            <th scope="col">Recorded</th>
            <th scope="col">Sleep</th>
            <th scope="col">Resting HR</th>
            <th scope="col">Mood</th>
            <th scope="col">Source</th>
            {review && <th scope="col">Review</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={row.id === highlightId ? 'p-table__row--highlight' : undefined}>
              <td className="p-table__time">{formatUtc(row.recorded_at)}</td>
              <td>
                <Value value={row.sleep_duration_hours} unit="h" />
              </td>
              <td>
                <Value value={row.resting_heart_rate} unit="bpm" />
              </td>
              <td>
                {row.mood_rating === null ? (
                  <Value value={null} />
                ) : (
                  <span>
                    {row.mood_rating} <span className="p-table__mood-label">{MOOD_LABELS[row.mood_rating]}</span>
                  </span>
                )}
              </td>
              <td>
                <ProvenanceBadge source={row.source} isSimulated={row.is_simulated} />
              </td>
              {review && <td className="p-table__review">{review(row)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {loading && <p className="p-table__status p-caption">Refreshing…</p>}
    </div>
  )
}

import type { ReviewLabelValue } from '../api/trends'
import { formatUtc } from '../lib/format'
import { href } from '../lib/route'
import { type CheckinRow, LinkButton, ReviewLabel, TextLink } from '../ui'

/**
 * Review cell of a Recent check-ins row.
 * - Stored review (anomaly_results row): its label.
 * - Your own check-in with no stored review: "Review pending" + Retry. Survives reloads, because
 *   it is read from the database, not from page state.
 * - Anything else (synthetic history, or stored reviews could not be read): Health trends
 *   reviews every check-in on read, so link there.
 */
export function HistoryReview({
  row,
  stored,
  busy,
  onRetry,
}: {
  row: CheckinRow
  /** null = stored reviews unknown (not loaded or the read failed). */
  stored: ReadonlyMap<string, ReviewLabelValue> | null
  busy: boolean
  onRetry: (checkinId: string) => void
}) {
  const label = stored?.get(row.id)
  if (label) return <ReviewLabel label={label} />
  if (stored && row.source === 'self_report') {
    return (
      <>
        <span className="p-badge p-badge--pending">Review pending</span>
        <LinkButton onClick={() => onRetry(row.id)} disabled={busy}>
          {busy ? 'Reviewing…' : 'Retry'}
          <span className="p-visually-hidden">: check-in from {formatUtc(row.recorded_at)}</span>
        </LinkButton>
      </>
    )
  }
  return <TextLink href={href('trends', row.id)}>View in trends</TextLink>
}

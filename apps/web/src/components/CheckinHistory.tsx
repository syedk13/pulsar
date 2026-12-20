import type { ReactNode } from 'react'

import type { HealthCheckin } from '../lib/types'
import { type CheckinRow, CheckinTable, LinkButton, Notice } from '../ui'

interface Props {
  rows: HealthCheckin[]
  loading: boolean
  error: string | null
  highlightId: string | null
  onRetry: () => void
  /** Review column cell, see HistoryReview. */
  review?: (row: CheckinRow) => ReactNode
}

export function CheckinHistory({ rows, loading, error, highlightId, onRetry, review }: Props) {
  if (error) {
    return (
      <Notice tone="alert" action={<LinkButton onClick={onRetry}>Retry</LinkButton>}>
        {error}
      </Notice>
    )
  }
  return <CheckinTable rows={rows} loading={loading} highlightId={highlightId} review={review} />
}

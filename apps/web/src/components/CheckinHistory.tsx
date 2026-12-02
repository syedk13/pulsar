import type { HealthCheckin } from '../lib/types'
import { CheckinTable, LinkButton, Notice } from '../ui'

interface Props {
  rows: HealthCheckin[]
  loading: boolean
  error: string | null
  highlightId: string | null
  onRetry: () => void
}

export function CheckinHistory({ rows, loading, error, highlightId, onRetry }: Props) {
  if (error) {
    return (
      <Notice tone="alert" action={<LinkButton onClick={onRetry}>Retry</LinkButton>}>
        {error}
      </Notice>
    )
  }
  return <CheckinTable rows={rows} loading={loading} highlightId={highlightId} />
}

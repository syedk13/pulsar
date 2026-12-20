import type { AnalyzeResponse } from '../api/analyze'
import { formatUsual, formatValue, indicator } from '../lib/indicators'
import { href } from '../lib/route'
import { LinkButton, Notice, ReviewLabel, TextLink } from '../ui'

export type ReviewState =
  | { status: 'pending' }
  | { status: 'done'; result: AnalyzeResponse }
  | { status: 'failed'; message: string }

/**
 * Review of the check-in that was just saved (POST /analyze). Quiet by design: a failure here never
 * touches the saved check-in, it only offers a retry.
 */
export function CheckinReview({
  state,
  checkinId,
  onRetry,
}: {
  state: ReviewState
  checkinId: string
  onRetry: () => void
}) {
  if (state.status === 'pending') {
    return <Notice title="Reviewing">Comparing this check-in with your usual pattern…</Notice>
  }

  if (state.status === 'failed') {
    return (
      <Notice title="Review pending" action={<LinkButton onClick={onRetry}>Retry</LinkButton>}>
        Your check-in is saved. The review has not run yet: {state.message}
      </Notice>
    )
  }

  const { result } = state
  return (
    <Notice title="Review saved">
      <div className="p-list">
        <div>
          <ReviewLabel label={result.label} />
        </div>
        <p className="p-text">{result.explanation}</p>
        {result.contributing_changes.length > 0 && (
          <ul className="p-list p-num" aria-label="What differs from your usual">
            {result.contributing_changes.map((c) => (
              <li key={c.feature}>
                <span className="p-strong">{indicator(c.feature).name}</span> ·{' '}
                {c.basis === 'this_checkin' ? 'This check-in' : 'Average of the last 3 check-ins'}:{' '}
                {formatValue(c.feature, c.observed)}, your usual {formatUsual(c.feature, c.baseline)}
              </li>
            ))}
          </ul>
        )}
        <p className="p-text p-caption p-muted">
          Model <span className="p-num">{result.model_version}</span>. Decision support, not a diagnosis.{' '}
          <TextLink href={href('trends', checkinId)}>See it in Health trends</TextLink>
        </p>
      </div>
    </Notice>
  )
}

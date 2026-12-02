export type ReviewLabelValue = 'within_baseline' | 'worth_reviewing' | 'insufficient_data'

const TEXT: Record<ReviewLabelValue, string> = {
  within_baseline: 'Within baseline',
  worth_reviewing: 'Worth reviewing',
  insufficient_data: 'Collecting baseline',
}

const TONE: Record<ReviewLabelValue, string> = {
  within_baseline: 'p-badge--nominal',
  worth_reviewing: 'p-badge--attention',
  insufficient_data: 'p-badge--pending',
}

/** Visual for the POST /analyze label. Severity is the inverted fill, never a hue. Not used until M5. */
export function ReviewLabel({ label = 'within_baseline' }: { label?: ReviewLabelValue }) {
  return <span className={`p-badge ${TONE[label]}`}>{TEXT[label]}</span>
}

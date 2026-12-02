import type { IndicatorField } from '../api/trends'
import { MOOD_LABELS } from '../checkin/validation'
import { num } from './format'

export interface IndicatorMeta {
  field: IndicatorField
  /** Sentence-case name for copy. */
  name: string
  /** Short name for tables and readouts. */
  short: string
  unit: string
  decimals: number
  /** Fixed y-axis domain so a chart never implies a health range. These are field bounds. */
  domain: [number, number]
}

export const INDICATORS: IndicatorMeta[] = [
  { field: 'sleep_duration_hours', name: 'Sleep', short: 'Sleep', unit: 'h', decimals: 2, domain: [0, 12] },
  {
    field: 'resting_heart_rate',
    name: 'Resting heart rate',
    short: 'Resting HR',
    unit: 'bpm',
    decimals: 1,
    domain: [30, 110],
  },
  { field: 'mood_rating', name: 'Mood', short: 'Mood', unit: '', decimals: 1, domain: [1, 5] },
]

export function indicator(field: IndicatorField): IndicatorMeta {
  return INDICATORS.find((i) => i.field === field)!
}

/** "78 bpm", "6.25 h", "4 Good" (mood shows its label when it is a whole number). */
export function formatValue(field: IndicatorField, value: number): string {
  const meta = indicator(field)
  if (field === 'mood_rating') {
    const label = Number.isInteger(value) ? MOOD_LABELS[value] : undefined
    return label ? `${value} ${label}` : num(value, meta.decimals)
  }
  return `${num(value, meta.decimals)} ${meta.unit}`
}

/** Plain words for a review label. */
export const REVIEW_WORDS = {
  within_baseline: 'Within your usual',
  worth_reviewing: 'Worth reviewing',
  insufficient_data: 'Collecting baseline',
} as const

/** A "your usual" value: one decimal, like the review explanation ("usual 6.0 h", "usual 63.5 bpm"). */
export function formatUsual(field: IndicatorField, value: number): string {
  const meta = indicator(field)
  const text = field === 'sleep_duration_hours' ? value.toFixed(1) : num(value, 1)
  return meta.unit ? `${text} ${meta.unit}` : text
}

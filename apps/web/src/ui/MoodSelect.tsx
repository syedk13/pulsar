import { MOOD_LABELS } from '../checkin/validation'
import { LinkButton } from './TextLink'

export { MOOD_LABELS }

const MOODS = [1, 2, 3, 4, 5] as const

/** Five radio chips on the pulsar-mood-1to5-v1 scale. `value` is '1'..'5', or '' when unset. */
export function MoodSelect({
  value,
  onChange,
  disabled = false,
  error,
  legend = 'Mood',
  name = 'mood',
}: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  error?: string
  legend?: string
  name?: string
}) {
  return (
    <fieldset className="p-mood" disabled={disabled}>
      <legend className="p-mood__legend p-micro-cap">{legend}</legend>
      <div className="p-mood__chips">
        {MOODS.map((n) => (
          <label key={n} className="p-chip">
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === String(n)}
              onChange={() => onChange(String(n))}
              className="p-visually-hidden"
            />
            <span className="p-chip__num">{n}</span>
            <span>{MOOD_LABELS[n]}</span>
          </label>
        ))}
        {value !== '' && (
          <LinkButton className="p-mood__clear" onClick={() => onChange('')}>
            Clear
          </LinkButton>
        )}
      </div>
      {error && (
        <p role="alert" className="p-mood__error p-caption">
          — {error}
        </p>
      )}
    </fieldset>
  )
}

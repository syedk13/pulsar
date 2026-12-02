import type { ChangeEvent } from 'react'

export interface TextInputProps {
  id: string
  label: string
  unit?: string
  hint?: string
  error?: string
  tone?: 'dark' | 'light'
  /** CSS width of the field; ~128px for numeric telemetry. Default 100%. */
  width?: number | string
  type?: string
  inputMode?: 'text' | 'decimal' | 'numeric' | 'email'
  value: string
  placeholder?: string
  disabled?: boolean
  required?: boolean
  step?: string
  min?: string
  max?: string
  autoComplete?: string
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
}

/** Labelled field with unit, hint and inline error. Errors use a 2px border and bold text, no colour. */
export function TextInput({
  id,
  label,
  unit,
  hint,
  error,
  tone = 'dark',
  width,
  type = 'text',
  inputMode,
  value,
  placeholder,
  disabled,
  required,
  step,
  min,
  max,
  autoComplete,
  onChange,
}: TextInputProps) {
  const messageId = error || hint ? `${id}-message` : undefined
  return (
    <div className={tone === 'light' ? 'p-field p-field--light' : 'p-field'}>
      <label htmlFor={id} className="p-field__label p-micro-cap">
        {label}
      </label>
      <div className="p-field__row">
        <input
          id={id}
          className="p-input"
          style={width !== undefined ? { width } : undefined}
          type={type}
          inputMode={inputMode}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          step={step}
          min={min}
          max={max}
          autoComplete={autoComplete}
          onChange={onChange}
          aria-invalid={!!error}
          aria-describedby={messageId}
        />
        {unit && <span className="p-field__unit p-micro-cap">{unit}</span>}
      </div>
      {error ? (
        <p id={messageId} role="alert" className="p-field__error p-caption">
          — {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="p-field__hint p-caption">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

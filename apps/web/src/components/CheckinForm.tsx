import type { SupabaseClient } from '@supabase/supabase-js'
import { type FormEvent, useState } from 'react'

import { buildFormCheckin, type CheckinFormValues, EMPTY_FORM, validateCheckin } from '../checkin/validation'
import { createCheckin } from '../data/checkins'
import { DbError, UNIQUE_VIOLATION } from '../data/errors'
import type { CheckinField, HealthCheckin } from '../lib/types'
import { Button, MoodSelect, Notice, TextInput } from '../ui'

type Errors = Partial<Record<CheckinField | 'form', string>>

interface Props {
  client: SupabaseClient
  profileId: string
  /** True when today's check-in exists (or history is still loading). */
  disabled: boolean
  onSaved: (row: HealthCheckin) => void
  /** The database rejected the insert because today's check-in already exists (23505). */
  onAlreadyCheckedIn: () => void
}

const TELEMETRY_WIDTH = 128

export function CheckinForm({ client, profileId, disabled, onSaved, onAlreadyCheckedIn }: Props) {
  const [values, setValues] = useState<CheckinFormValues>(EMPTY_FORM)
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  function set(field: CheckinField, value: string) {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined, form: undefined }))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (submitting || disabled) return
    setSubmitError(null)
    const result = validateCheckin(values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSubmitting(true)
    try {
      const saved = await createCheckin(client, buildFormCheckin(profileId, result.value, new Date()))
      setValues(EMPTY_FORM)
      onSaved(saved)
    } catch (err) {
      if (err instanceof DbError && err.code === UNIQUE_VIOLATION) {
        // Not a failure to report: the page shows "already checked in today" and re-reads.
        setValues(EMPTY_FORM)
        onAlreadyCheckedIn()
        return
      }
      setSubmitError(err instanceof Error ? err.message : 'Could not save the check-in.')
    } finally {
      setSubmitting(false)
    }
  }

  const locked = submitting || disabled

  return (
    <form noValidate onSubmit={onSubmit} className="p-stack" aria-busy={submitting}>
      <fieldset disabled={locked} className="p-stack">
        <TextInput
          id="sleep"
          label="Sleep last night"
          unit="hours"
          width={TELEMETRY_WIDTH}
          type="number"
          inputMode="decimal"
          step="0.1"
          min="0"
          max="24"
          placeholder="e.g. 6.5"
          value={values.sleep_duration_hours}
          onChange={(e) => set('sleep_duration_hours', e.target.value)}
          error={errors.sleep_duration_hours}
        />
        <TextInput
          id="rhr"
          label="Resting heart rate (morning)"
          unit="bpm"
          width={TELEMETRY_WIDTH}
          type="number"
          inputMode="numeric"
          step="1"
          min="20"
          max="250"
          placeholder="e.g. 58"
          value={values.resting_heart_rate}
          onChange={(e) => set('resting_heart_rate', e.target.value)}
          error={errors.resting_heart_rate}
        />
        <MoodSelect
          value={values.mood_rating}
          onChange={(v) => set('mood_rating', v)}
          disabled={locked}
          error={errors.mood_rating}
        />
      </fieldset>

      <p className="p-text p-caption p-muted">
        Leave a field blank if you don't have it today; it is saved as missing, not as zero.
      </p>
      {errors.form && (
        <p role="alert" className="p-error p-caption">
          — {errors.form}
        </p>
      )}
      {submitError && <Notice tone="alert">{submitError}</Notice>}
      <div>
        <Button type="submit" disabled={locked}>
          {submitting ? 'Saving…' : 'Save check-in'}
        </Button>
      </div>
    </form>
  )
}

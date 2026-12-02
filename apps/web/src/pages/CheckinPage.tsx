import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'

import { CheckinForm } from '../components/CheckinForm'
import { CheckinHistory } from '../components/CheckinHistory'
import { MOOD_LABELS } from '../checkin/validation'
import { listCheckins } from '../data/checkins'
import { ALREADY_CHECKED_IN_TODAY } from '../data/errors'
import { formatUtc, utcDate } from '../lib/format'
import type { CrewProfile, HealthCheckin } from '../lib/types'
import { Band, Notice, ProvenanceBadge, Value } from '../ui'

const HISTORY_LIMIT = 10

/** Daily check-in for the signed-in user's crew profile. */
export function CheckinPage({ client, profile }: { client: SupabaseClient; profile: CrewProfile }) {
  return <LinkedCheckin client={client} profile={profile} />
}

function LinkedCheckin({ client, profile }: { client: SupabaseClient; profile: CrewProfile }) {
  const [rows, setRows] = useState<HealthCheckin[]>([])
  const [loading, setLoading] = useState(true)
  const [loadedOnce, setLoadedOnce] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastSaved, setLastSaved] = useState<HealthCheckin | null>(null)
  // UTC date on which the database answered 23505. Keeps the form locked even if the
  // device clock disagrees with the server about which day it is.
  const [duplicateDay, setDuplicateDay] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(await listCheckins(client, profile.id, HISTORY_LIMIT))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load check-ins.')
    } finally {
      setLoading(false)
      setLoadedOnce(true)
    }
  }, [client, profile.id])

  useEffect(() => {
    void reload()
  }, [reload])

  function onSaved(row: HealthCheckin) {
    setLastSaved(row)
    // Show the saved row immediately, then re-read so the list matches the database.
    setRows((prev) => [row, ...prev.filter((r) => r.id !== row.id)].slice(0, HISTORY_LIMIT))
    void reload()
  }

  function onAlreadyCheckedIn() {
    setDuplicateDay(utcDate(new Date()))
    void reload()
  }

  // The cap (migration 4) applies to every source, so any row dated today counts.
  const today = utcDate(new Date())
  const todays = rows.find((r) => utcDate(r.recorded_at) === today)
  const alreadyToday = !!todays || duplicateDay === today
  const formDisabled = alreadyToday || !loadedOnce

  const eyebrow = [profile.display_name, profile.profile_code, profile.mission_label].filter(Boolean).join(' · ')

  return (
    <>
      <Band eyebrow={eyebrow} title="Daily check-in" headingLevel={1}>
        {lastSaved && (
          <Notice tone="success">
            Check-in saved at <span className="p-num">{formatUtc(lastSaved.recorded_at)}</span> as self-reported.
          </Notice>
        )}
        {alreadyToday && (
          <Notice>
            <p className="p-text p-strong">{ALREADY_CHECKED_IN_TODAY}</p>
            {todays ? (
              <TodaySummary row={todays} />
            ) : (
              <p className="p-text">{loading ? 'Loading it…' : 'It will appear in the history below.'}</p>
            )}
          </Notice>
        )}
        <CheckinForm
          client={client}
          profileId={profile.id}
          disabled={formDisabled}
          onSaved={onSaved}
          onAlreadyCheckedIn={onAlreadyCheckedIn}
        />
      </Band>

      <Band title="Recent check-ins" size="md" tone="soft">
        <CheckinHistory
          rows={rows}
          loading={loading}
          error={error}
          highlightId={lastSaved?.id ?? null}
          onRetry={() => void reload()}
        />
      </Band>
    </>
  )
}

function TodaySummary({ row }: { row: HealthCheckin }) {
  return (
    <dl className="p-summary p-num">
      <div>
        <dt className="p-micro-cap">Recorded</dt>
        <dd>{formatUtc(row.recorded_at)}</dd>
      </div>
      <div>
        <dt className="p-micro-cap">Sleep</dt>
        <dd>
          <Value value={row.sleep_duration_hours} unit="h" />
        </dd>
      </div>
      <div>
        <dt className="p-micro-cap">Resting HR</dt>
        <dd>
          <Value value={row.resting_heart_rate} unit="bpm" />
        </dd>
      </div>
      <div>
        <dt className="p-micro-cap">Mood</dt>
        <dd>
          {row.mood_rating === null ? (
            <Value value={null} />
          ) : (
            <>
              {row.mood_rating} <span className="p-muted">{MOOD_LABELS[row.mood_rating]}</span>
            </>
          )}
        </dd>
      </div>
      <div>
        <dt className="p-visually-hidden">Source</dt>
        <dd>
          <ProvenanceBadge source={row.source} isSimulated={row.is_simulated} />
        </dd>
      </div>
    </dl>
  )
}

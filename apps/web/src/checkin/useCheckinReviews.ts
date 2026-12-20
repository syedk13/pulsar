import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useRef, useState } from 'react'

import { analyzeCheckin } from '../api/analyze'
import type { ReviewLabelValue } from '../api/trends'
import type { ReviewState } from '../components/CheckinReview'
import { listStoredReviews } from '../data/reviews'

/**
 * Reviews (POST /analyze) of the check-ins on the Check-in page.
 *
 * - `stored`: which listed check-ins have a stored review, read from anomaly_results, so a
 *   missing review still shows as pending after a reload. null = unknown (read failed).
 * - `review(id)`: runs POST /analyze for one check-in. At most one request per check-in is in
 *   flight; a second tap while it runs does nothing. The API upserts, so retrying a check-in
 *   that already has a review updates that row.
 * - Never touches the check-in itself: a failed review leaves the save as it is.
 */
export function useCheckinReviews(client: SupabaseClient, profileId: string) {
  const [stored, setStored] = useState<ReadonlyMap<string, ReviewLabelValue> | null>(null)
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set())
  // Full result for the check-in saved in this visit (the notice above the form).
  const [notice, setNotice] = useState<{ checkinId: string; state: ReviewState } | null>(null)
  // Failure of a retry started from the history table.
  const [retryError, setRetryError] = useState<string | null>(null)
  const inFlight = useRef(new Set<string>())
  // Results received in this visit. They win over a read that started before they were saved.
  const learned = useRef(new Map<string, ReviewLabelValue>())
  const noticeFor = useRef<string | null>(null)

  const loadStored = useCallback(
    async (checkinIds: string[]) => {
      try {
        const fetched = await listStoredReviews(client, checkinIds)
        for (const [id, label] of learned.current) fetched.set(id, label)
        setStored(fetched)
      } catch {
        setStored(null) // quiet: rows then link to Health trends instead of offering a retry
      }
    },
    [client],
  )

  const review = useCallback(
    async (checkinId: string) => {
      if (inFlight.current.has(checkinId)) return // double tap
      inFlight.current.add(checkinId)
      setBusy(new Set(inFlight.current))
      const showNotice = noticeFor.current === checkinId
      if (showNotice) setNotice({ checkinId, state: { status: 'pending' } })
      else setRetryError(null)
      try {
        const result = await analyzeCheckin(client, profileId, checkinId)
        learned.current.set(checkinId, result.label)
        setStored((prev) => (prev ? new Map(prev).set(checkinId, result.label) : prev))
        if (showNotice) setNotice({ checkinId, state: { status: 'done', result } })
      } catch (err) {
        const message = err instanceof Error ? err.message : 'The review could not run.'
        if (showNotice) setNotice({ checkinId, state: { status: 'failed', message } })
        else setRetryError(message)
      } finally {
        inFlight.current.delete(checkinId)
        setBusy(new Set(inFlight.current))
      }
    },
    [client, profileId],
  )

  /** Called once a check-in is saved: review it and show the result above the form. */
  const reviewSaved = useCallback(
    (checkinId: string) => {
      noticeFor.current = checkinId
      void review(checkinId)
    },
    [review],
  )

  return { stored, busy, notice, retryError, loadStored, review, reviewSaved }
}

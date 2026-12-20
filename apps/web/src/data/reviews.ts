import type { SupabaseClient } from '@supabase/supabase-js'

import type { ReviewLabelValue } from '../api/trends'
import { toDbError } from './errors'

/**
 * Stored POST /analyze results for these check-ins, as check-in id → label (newest row if a
 * check-in has results from more than one model version). A check-in that is missing from the
 * map has no stored review. RLS limits the read to the signed-in user's own results.
 */
export async function listStoredReviews(
  client: SupabaseClient,
  checkinIds: string[],
): Promise<Map<string, ReviewLabelValue>> {
  const reviews = new Map<string, ReviewLabelValue>()
  if (checkinIds.length === 0) return reviews
  const { data, error } = await client
    .from('anomaly_results')
    .select('checkin_id, review_label, created_at')
    .in('checkin_id', checkinIds)
    .order('created_at', { ascending: true })
    .overrideTypes<{ checkin_id: string; review_label: ReviewLabelValue; created_at: string }[], { merge: false }>()
  if (error) throw toDbError(error)
  for (const row of data ?? []) reviews.set(row.checkin_id, row.review_label) // later rows win
  return reviews
}

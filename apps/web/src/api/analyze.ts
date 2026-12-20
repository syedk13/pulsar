import type { SupabaseClient } from '@supabase/supabase-js'

import { ApiError, apiPost } from './client'
import type { ContributingChange, ReviewLabelValue } from './trends'

/** Response of POST /analyze. The API returns 200 only after the row is saved in `anomaly_results`. */
export interface AnalyzeResponse {
  checkin_id: string | null
  /** Isolation Forest score in (0, 1); null for insufficient_data. */
  score: number | null
  label: ReviewLabelValue
  explanation: string
  contributing_changes: ContributingChange[]
  model_version: string
}

/** POST /analyze for one check-in: compares it with the profile's own history and stores the result. */
export async function analyzeCheckin(
  client: SupabaseClient,
  profileId: string,
  checkinId: string,
  signal?: AbortSignal,
): Promise<AnalyzeResponse> {
  try {
    return await apiPost<AnalyzeResponse>(client, '/analyze', { profile_id: profileId, checkin_id: checkinId }, signal)
  } catch (err) {
    // The generic 404 text talks about the profile; here it can also be the check-in.
    if (err instanceof ApiError && err.status === 404) {
      throw new ApiError('The API could not find this check-in for your profile.', 404)
    }
    throw err
  }
}

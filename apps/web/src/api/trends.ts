import type { SupabaseClient } from '@supabase/supabase-js'

import type { CheckinSource } from '../lib/types'
import { apiGet } from './client'

export type IndicatorField = 'sleep_duration_hours' | 'resting_heart_rate' | 'mood_rating'
export type ReviewLabelValue = 'within_baseline' | 'worth_reviewing' | 'insufficient_data'

export interface IndicatorReview {
  status: 'used' | 'not_recorded' | 'short_history'
  values_in_window: number
  observed: number | null
  baseline: number | null
  spread: number | null
  usual_low: number | null
  usual_high: number | null
  unit: string
}

export interface ContributingChange {
  feature: IndicatorField
  observed: number
  baseline: number
  unit: string
  basis: 'this_checkin' | 'last_3_checkins'
}

export interface CheckinReview {
  label: ReviewLabelValue
  score: number | null
  explanation: string
  contributing_changes: ContributingChange[]
  flag_path: 'combination' | 'single_indicator' | null
  window: { id: string; recorded_at: string }[]
  indicators: Partial<Record<IndicatorField, IndicatorReview>>
}

export interface TrendCheckin {
  id: string
  recorded_at: string
  sleep_duration_hours: number | null
  resting_heart_rate: number | null
  mood_rating: number | null
  source: CheckinSource
  is_simulated: boolean
  review: CheckinReview
}

export interface MissionInfo {
  label: string
  start: string
  days: number
  is_simulated: boolean
}

export interface TrendsResponse {
  profile_id: string
  model_version: string
  usual_band: string
  mission: MissionInfo
  /** Oldest first. */
  checkins: TrendCheckin[]
}

/** GET /profiles/{id}/trends: every check-in with its review. Read-only on the server. */
export function getTrends(client: SupabaseClient, profileId: string, signal?: AbortSignal) {
  return apiGet<TrendsResponse>(client, `/profiles/${encodeURIComponent(profileId)}/trends`, signal)
}

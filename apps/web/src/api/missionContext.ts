import type { SupabaseClient } from '@supabase/supabase-js'

import { apiGet } from './client'

export interface ContextPoint {
  t: string
  mean: number | null
  max: number | null
}

export interface ReferenceLine {
  value: number
  label: string
  source: string
}

export interface ContextSeries {
  measurement_type: string
  title: string
  unit: string
  note: string
  source: string
  instrument: string
  location_context: string
  is_simulated: boolean
  latest_at: string | null
  latest_value: number | null
  is_stale: boolean
  stale_reason: string | null
  reference_lines: ReferenceLine[]
  points: ContextPoint[]
}

export interface EnvironmentLabel {
  label: string
  start: string
  end: string
  peak: number
  unit: string
  rule: string
  source: string
  is_simulated: boolean
  active: boolean
}

export interface MissionEvent {
  event_type: string
  level: string | null
  start_time: string
  end_time: string | null
  source: string
  is_simulated: boolean
  link: string | null
}

export interface MissionContextResponse {
  generated_at: string
  stale_after_minutes: number
  note: string
  series: ContextSeries[]
  labels: EnvironmentLabel[]
  events: MissionEvent[]
}

/** GET /mission-context: environment context only, never personal data. */
export function getMissionContext(client: SupabaseClient, signal?: AbortSignal) {
  return apiGet<MissionContextResponse>(client, '/mission-context', signal)
}

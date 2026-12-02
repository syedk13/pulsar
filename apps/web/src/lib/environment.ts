// Environment labels in plain words. Environment context only: never about a person.

const WORDS: Record<string, string> = {
  ppco2_above_1h_limit: 'CO2 above 1-hour limit',
  ppco2_above_7d_guidance: 'CO2 at or above 7-day guideline',
}

const S_NAMES: Record<string, string> = { S1: 'Minor', S2: 'Moderate', S3: 'Strong', S4: 'Severe', S5: 'Extreme' }

export function labelWords(label: string): string {
  if (WORDS[label]) return WORDS[label]
  const storm = /^solar_storm_(S[1-5])$/.exec(label)
  if (storm) return `Solar radiation storm ${storm[1]} (${S_NAMES[storm[1]]})`
  return label
}

const EVENT_WORDS: Record<string, string> = {
  S_SCALE: 'Solar radiation storm',
  CO2_EXCURSION: 'Cabin CO2 excursion',
  SEP: 'Solar energetic particle event',
  FLR: 'Solar flare',
  CME: 'Coronal mass ejection',
  GST: 'Geomagnetic storm',
}

export function eventWords(eventType: string, level: string | null): string {
  const name = EVENT_WORDS[eventType] ?? eventType
  if (!level) return name
  return eventType === 'CO2_EXCURSION' ? `${name}: ${labelWords(level)}` : `${name} ${level}`
}

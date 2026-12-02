// All mission data is on UTC (the synthetic mission clock), so timestamps are shown in UTC.

export function formatUtc(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC`
}

export function utcDate(iso: string | Date): string {
  return (typeof iso === 'string' ? new Date(iso) : iso).toISOString().slice(0, 10)
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** "5 min ago", "3 h ago", "33 days ago". */
export function ago(iso: string, now: Date): string {
  const ms = now.getTime() - new Date(iso).getTime()
  if (ms < MINUTE) return 'just now'
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min ago`
  if (ms < DAY) return `${Math.floor(ms / HOUR)} h ago`
  const days = Math.floor(ms / DAY)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}

/** Mission day, 1-indexed from the mission start (day 1 = start date, UTC). */
export function missionDay(iso: string | Date, missionStart: string): number {
  const t = typeof iso === 'string' ? new Date(iso) : iso
  const start = new Date(missionStart)
  return Math.floor((Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - start.getTime()) / DAY) + 1
}

/** "2026-09-12" from an ISO timestamp, in UTC. */
export function shortDate(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10)
}

/** Round for display without trailing noise: 63.5, 6.25, 4. */
export function num(value: number, decimals = 2): string {
  return String(Number(value.toFixed(decimals)))
}

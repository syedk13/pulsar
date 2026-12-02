// Recharts draws SVG with presentation attributes, so resolve the design tokens once.

function token(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

let cached: ChartTheme | null = null

export interface ChartTheme {
  line: string
  band: string
  grid: string
  axis: string
  page: string
  strong: string
  muted: string
  font: string
}

export function chartTheme(): ChartTheme {
  cached ??= {
    line: token('--text-primary', '#ffffff'),
    band: token('--chart-band', '#1c1c21'),
    grid: token('--border-default', '#3a3a3f'),
    axis: token('--text-tertiary', '#9a9aa3'),
    page: token('--surface-page', '#000000'),
    strong: token('--border-strong', '#ffffff'),
    muted: token('--text-secondary', '#f0f0fa'),
    font: token('--font-sans', 'system-ui, sans-serif'),
  }
  return cached
}

const DAY = 86_400_000

/** UTC midnight of the timestamp's day, in ms. */
export function utcDay(t: number): number {
  return Math.floor(t / DAY) * DAY
}

/** Weekly ticks (UTC midnights) covering [start, end]. */
export function weeklyTicks(start: number, end: number): number[] {
  const ticks = []
  for (let t = utcDay(start); t <= end; t += 7 * DAY) ticks.push(t)
  return ticks
}

/** "09-12" tick label (UTC). */
export function tickDate(t: number): string {
  return new Date(t).toISOString().slice(5, 10)
}

export { DAY }

import { chartTheme } from '../../lib/chartTheme'

function Swatch({ kind }: { kind: 'self' | 'sim' | 'flag' | 'band' | 'gap' }) {
  const t = chartTheme()
  return (
    <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true" focusable="false">
      {kind === 'band' && <rect x="1" y="3" width="20" height="10" fill={t.band} />}
      {kind === 'self' && <circle cx="11" cy="8" r="3.5" fill={t.line} />}
      {kind === 'sim' && <circle cx="11" cy="8" r="3.5" fill={t.page} stroke={t.line} strokeWidth="1.5" />}
      {kind === 'flag' && (
        <>
          <circle cx="11" cy="8" r="7" fill="none" stroke={t.strong} strokeWidth="1.5" />
          <circle cx="11" cy="8" r="3" fill={t.line} />
        </>
      )}
      {kind === 'gap' && (
        <>
          <line x1="1" y1="8" x2="7" y2="8" stroke={t.line} strokeWidth="1.5" />
          <line x1="15" y1="8" x2="21" y2="8" stroke={t.line} strokeWidth="1.5" />
        </>
      )}
    </svg>
  )
}

export function TrendsLegend() {
  return (
    <ul className="p-legend p-caption" aria-label="Chart legend">
      <li>
        <Swatch kind="self" /> Self-reported
      </li>
      <li>
        <Swatch kind="sim" /> Simulated · synthetic
      </li>
      <li>
        <Swatch kind="band" /> Your usual (normal day-to-day range)
      </li>
      <li>
        <Swatch kind="flag" /> Worth reviewing
      </li>
      <li>
        <Swatch kind="gap" /> Gap: no check-in that day
      </li>
    </ul>
  )
}

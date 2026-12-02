import type { CheckinSource } from '../lib/types'

/** Who or what produced a reading. Simulated rows use the dashed pending outline. */
export function ProvenanceBadge({
  source = 'self_report',
  isSimulated = false,
}: {
  source?: CheckinSource
  isSimulated?: boolean
}) {
  const simulated = isSimulated || source === 'synthetic'
  const label = simulated ? 'Simulated · synthetic' : source === 'wearable' ? 'Wearable' : 'Self-reported'
  return <span className={simulated ? 'p-badge p-badge--pending' : 'p-badge p-badge--source'}>{label}</span>
}

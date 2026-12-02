/** Large tabular telemetry figure. `null` renders an em dash; the unit is hidden then. */
export function Readout({
  label,
  value,
  unit,
  baseline,
  note,
  size = 'lg',
}: {
  label: string
  value: number | string | null
  unit?: string
  baseline?: number | string
  note?: string
  size?: 'xl' | 'lg' | 'md'
}) {
  const missing = value === null
  const caption = [baseline !== undefined ? `Your usual ${baseline}${unit ? ` ${unit}` : ''}` : null, note]
    .filter(Boolean)
    .join(' · ')
  return (
    <div className="p-readout">
      <span className="p-readout__label p-micro-cap">{label}</span>
      <span className="p-readout__figure">
        <span
          className={`p-readout__value p-readout__value--${size}${missing ? ' p-readout__value--missing' : ''}`}
        >
          {missing ? '—' : value}
        </span>
        {unit && !missing && <span className="p-readout__unit p-micro-cap">{unit}</span>}
      </span>
      {caption && <span className="p-readout__caption p-caption">{caption}</span>}
    </div>
  )
}

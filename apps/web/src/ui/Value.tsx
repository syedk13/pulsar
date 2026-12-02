/** Inline number + unit. Missing values render as italic "missing", never 0. */
export function Value({
  value,
  unit,
  size,
}: {
  value: number | string | null | undefined
  unit?: string
  size?: number | string
}) {
  if (value === null || value === undefined || value === '') {
    return <span className="p-value--missing">missing</span>
  }
  return (
    <span className="p-value" style={size !== undefined ? { fontSize: size } : undefined}>
      {value}
      {unit && <span className="p-value__unit">{unit}</span>}
    </span>
  )
}

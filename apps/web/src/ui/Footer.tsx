export const DISCLAIMER =
  'Decision-support prototype, not a diagnostic tool. All crew profiles are fictional.'

/** Site footer carrying the required disclaimer, aligned to the 1200px band column. */
export function Footer({
  columns = [],
  legal = DISCLAIMER,
}: {
  columns?: { title: string; links: { label: string; href: string }[] }[]
  legal?: string
}) {
  return (
    <footer className="p-footer">
      <div className="p-footer__inner">
        {columns.length > 0 && (
          <div className="p-footer__columns">
            {columns.map((c) => (
              <div key={c.title} className="p-footer__column">
                <span className="p-footer__column-title p-micro-cap">{c.title}</span>
                {c.links.map((l) => (
                  <a key={l.label} href={l.href} className="p-micro-cap">
                    {l.label}
                  </a>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="p-footer__legal">
          <span>{legal}</span>
          <span className="p-num">PULSAR · UTC MISSION CLOCK</span>
        </div>
      </div>
    </footer>
  )
}

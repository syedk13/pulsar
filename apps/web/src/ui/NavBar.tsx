import type { ReactNode } from 'react'

export interface NavItem {
  id?: string
  label: string
  href?: string
}

/**
 * Top bar: PULSAR wordmark (17px system mono), optional items, trailing slot.
 * The first pass has no items; a mobile menu waits for M5 nav links.
 */
export function NavBar({
  items = [],
  active,
  onNavigate,
  right,
  overlay = false,
  brand = 'PULSAR',
}: {
  items?: NavItem[]
  active?: string
  onNavigate?: (id: string) => void
  right?: ReactNode
  overlay?: boolean
  brand?: string
}) {
  return (
    <header className={overlay ? 'p-nav p-nav--overlay' : 'p-nav'}>
      <div className="p-nav__start">
        <span className="p-wordmark">{brand}</span>
        {items.length > 0 && (
          <nav className="p-nav__items" aria-label="Main">
            {items.map((it) => {
              const key = it.id ?? it.label
              return (
                <a
                  key={key}
                  href={it.href ?? '#'}
                  className="p-nav__item"
                  aria-current={key === active ? 'page' : undefined}
                  onClick={(e) => {
                    if (onNavigate) {
                      e.preventDefault()
                      onNavigate(key)
                    }
                  }}
                >
                  {it.label}
                </a>
              )
            })}
          </nav>
        )}
      </div>
      {right && <div className="p-nav__end">{right}</div>}
    </header>
  )
}

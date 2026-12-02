import { useEffect, useState } from 'react'

export type Tab = 'overview' | 'checkin' | 'trends' | 'context'

export interface Route {
  tab: Tab
  /** Selected check-in on the Health trends tab (#trends/<id>). */
  checkinId: string | null
}

const TABS: Tab[] = ['overview', 'checkin', 'trends', 'context']

export function parseHash(hash: string): Route {
  const [tab, id] = hash.replace(/^#\/?/, '').split('/')
  return {
    tab: TABS.includes(tab as Tab) ? (tab as Tab) : 'overview',
    checkinId: tab === 'trends' && id ? decodeURIComponent(id) : null,
  }
}

export function href(tab: Tab, checkinId?: string | null): string {
  return checkinId ? `#${tab}/${encodeURIComponent(checkinId)}` : `#${tab}`
}

/** Hash-based routing (no router dependency): back/forward and reload keep the tab. */
export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

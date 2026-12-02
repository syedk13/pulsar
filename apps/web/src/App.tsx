import type { SupabaseClient } from '@supabase/supabase-js'
import { lazy, type ReactNode, Suspense } from 'react'

import type { Session } from '@supabase/supabase-js'

import { useSession } from './auth/useSession'
import { ProfileGate, useOwnProfile } from './components/ProfileGate'
import { SignIn } from './components/SignIn'
import { href, type Tab, useRoute } from './lib/route'
import { supabase, supabaseConfigError } from './lib/supabase'
import type { CrewProfile } from './lib/types'
import { CheckinPage } from './pages/CheckinPage'
import { OverviewPage } from './pages/OverviewPage'
import { Band, Footer, LinkButton, NavBar, type NavItem, Notice } from './ui'

// Chart pages load on demand so sign-in and check-in do not download the chart library.
const TrendsPage = lazy(() => import('./pages/TrendsPage').then((m) => ({ default: m.TrendsPage })))
const MissionContextPage = lazy(() =>
  import('./pages/MissionContextPage').then((m) => ({ default: m.MissionContextPage })),
)

const NAV: (NavItem & { id: Tab })[] = [
  { id: 'overview', label: 'Overview', href: href('overview') },
  { id: 'checkin', label: 'Check-in', href: href('checkin') },
  { id: 'trends', label: 'Health trends', href: href('trends') },
  { id: 'context', label: 'Mission context', href: href('context') },
]

export function App() {
  return supabase ? (
    <AuthedApp client={supabase} />
  ) : (
    <Shell>
      <Band>
        <h1 className="p-visually-hidden">Pulsar</h1>
        <Notice tone="alert">Supabase is not configured. {supabaseConfigError}</Notice>
      </Band>
    </Shell>
  )
}

function AuthedApp({ client }: { client: SupabaseClient }) {
  const session = useSession(client)

  if (session === undefined) {
    return (
      <Shell>
        <Band>
          <h1 className="p-visually-hidden">Pulsar</h1>
          <p className="p-text p-caption p-muted">Loading…</p>
        </Band>
      </Shell>
    )
  }
  if (!session) {
    return (
      <Shell>
        <SignIn client={client} />
      </Shell>
    )
  }
  return <SignedIn client={client} session={session} />
}

function SignedIn({ client, session }: { client: SupabaseClient; session: Session }) {
  const route = useRoute()
  const [profileState, retryProfile] = useOwnProfile(client, session.user.id)
  const gate = (title: string, page: (profile: CrewProfile) => ReactNode) => (
    <ProfileGate state={profileState} retry={retryProfile} userId={session.user.id} title={title}>
      {page}
    </ProfileGate>
  )
  return (
    <Shell
      nav={NAV}
      active={route.tab}
      right={
        <>
          <span className="p-user">{session.user.email}</span>
          <LinkButton onClick={() => void client.auth.signOut()}>Sign out</LinkButton>
        </>
      }
    >
      {route.tab === 'overview' && gate('Mission overview', (p) => <OverviewPage client={client} profile={p} />)}
      {route.tab === 'checkin' && gate('Daily check-in', (p) => <CheckinPage client={client} profile={p} />)}
      <Suspense
        fallback={
          <Band>
            <p className="p-text p-caption p-muted">Loading…</p>
          </Band>
        }
      >
        {route.tab === 'trends' &&
          gate('Health trends', (p) => <TrendsPage client={client} profile={p} selectedId={route.checkinId} />)}
        {route.tab === 'context' && <MissionContextPage client={client} />}
      </Suspense>
    </Shell>
  )
}

/** Page shell: NavBar (wordmark + account slot), stacked bands, Footer with the disclaimer. */
function Shell({
  children,
  right,
  nav,
  active,
}: {
  children: ReactNode
  right?: ReactNode
  nav?: NavItem[]
  active?: string
}) {
  return (
    <div className="p-app">
      <NavBar items={nav} active={active} right={right} />
      <main className="p-main">{children}</main>
      <Footer />
    </div>
  )
}

import type { SupabaseClient } from '@supabase/supabase-js'
import type { ReactNode } from 'react'

import { useSession } from './auth/useSession'
import { SignIn } from './components/SignIn'
import { supabase, supabaseConfigError } from './lib/supabase'
import { CheckinPage } from './pages/CheckinPage'
import { Band, Footer, LinkButton, NavBar, Notice } from './ui'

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
  return (
    <Shell
      right={
        <>
          <span className="p-user">{session.user.email}</span>
          <LinkButton onClick={() => void client.auth.signOut()}>Sign out</LinkButton>
        </>
      }
    >
      <CheckinPage client={client} user={session.user} />
    </Shell>
  )
}

/** Page shell: NavBar (wordmark + account slot), stacked bands, Footer with the disclaimer. */
function Shell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="p-app">
      <NavBar right={right} />
      <main className="p-main">{children}</main>
      <Footer />
    </div>
  )
}

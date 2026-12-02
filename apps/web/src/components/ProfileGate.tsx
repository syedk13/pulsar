import type { SupabaseClient } from '@supabase/supabase-js'
import { type ReactNode, useEffect, useState } from 'react'

import { getOwnProfile } from '../data/profile'
import type { CrewProfile } from '../lib/types'
import { Band, LinkButton, Notice } from '../ui'

export type ProfileState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'unlinked' }
  | { status: 'ready'; profile: CrewProfile }

/** The signed-in user's crew profile, loaded once per sign-in. */
export function useOwnProfile(client: SupabaseClient, userId: string) {
  const [state, setState] = useState<ProfileState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    getOwnProfile(client, userId)
      .then((profile) => {
        if (active) setState(profile ? { status: 'ready', profile } : { status: 'unlinked' })
      })
      .catch((err: Error) => active && setState({ status: 'error', message: err.message }))
    return () => {
      active = false
    }
  }, [client, userId, attempt])

  return [state, () => setAttempt((n) => n + 1)] as const
}

/** Shows the profile loading / error / unlinked states under the page title, else the page. */
export function ProfileGate({
  state,
  retry,
  userId,
  title,
  children,
}: {
  state: ProfileState
  retry: () => void
  userId: string
  title: string
  children: (profile: CrewProfile) => ReactNode
}) {
  if (state.status === 'ready') return children(state.profile)
  return (
    <Band title={title} headingLevel={1}>
      {state.status === 'loading' && <p className="p-text p-caption p-muted">Loading your crew profile…</p>}
      {state.status === 'error' && (
        <Notice tone="alert" action={<LinkButton onClick={retry}>Retry</LinkButton>}>
          Could not load your crew profile: {state.message}
        </Notice>
      )}
      {state.status === 'unlinked' && (
        <Notice title="This account isn't linked to a crew profile yet.">
          Ask the project owner to set <code>crew_profiles.user_id</code> for your account. Your account id
          is <code className="select-all">{userId}</code>.
        </Notice>
      )}
    </Band>
  )
}

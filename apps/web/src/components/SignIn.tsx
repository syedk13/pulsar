import type { SupabaseClient } from '@supabase/supabase-js'
import { type FormEvent, useState } from 'react'

import { Band, Button, TextInput } from '../ui'

export function SignIn({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)
    const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
    // On success, onAuthStateChange swaps this screen out.
    if (error) setError(error.message)
    setPending(false)
  }

  return (
    <Band title="Sign in" headingLevel={1}>
      <form onSubmit={onSubmit} className="p-stack p-measure">
        <p className="p-text p-secondary">Use the demo account for your fictional crew profile.</p>
        <TextInput
          id="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextInput
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p role="alert" className="p-error p-caption">
            — {error}
          </p>
        )}
        <Button type="submit" disabled={pending} fullWidth>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </Band>
  )
}

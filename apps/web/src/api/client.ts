import type { SupabaseClient } from '@supabase/supabase-js'

// One FastAPI base URL for the browser. Public by design: it carries no secret.
const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number | undefined

  constructor(message: string, status: number | undefined) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** GET a FastAPI endpoint as the signed-in user (Supabase access token as Bearer). */
export function apiGet<T>(client: SupabaseClient, path: string, signal?: AbortSignal): Promise<T> {
  return apiRequest<T>(client, 'GET', path, undefined, signal)
}

/** POST JSON to a FastAPI endpoint as the signed-in user. */
export function apiPost<T>(client: SupabaseClient, path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return apiRequest<T>(client, 'POST', path, body, signal)
}

async function apiRequest<T>(
  client: SupabaseClient,
  method: 'GET' | 'POST',
  path: string,
  body: unknown,
  signal: AbortSignal | undefined,
): Promise<T> {
  if (!BASE_URL) throw new ApiError('VITE_API_BASE_URL must be set in the repo-root .env.', undefined)
  const { data } = await client.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new ApiError('Your session has expired. Sign in again.', 401)

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError('Could not reach the Pulsar API. Check that it is running and try again.', undefined)
  }
  if (response.ok) return (await response.json()) as T
  if (response.status === 401) throw new ApiError('Your session has expired. Sign in again.', 401)
  if (response.status === 404) throw new ApiError('Your crew profile was not found.', 404)
  if (response.status === 503) {
    throw new ApiError('The Pulsar API could not reach the database. Try again in a moment.', 503)
  }
  throw new ApiError(`The Pulsar API answered with an error (${response.status}).`, response.status)
}

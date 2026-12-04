'use client'

const STORAGE_KEY = 'resident_portal_sandbox_token'

export function getStoredSandboxToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredSandboxToken(token: string | null): void {
  if (typeof window === 'undefined') return
  try {
    if (token) {
      window.sessionStorage.setItem(STORAGE_KEY, token)
    } else {
      window.sessionStorage.removeItem(STORAGE_KEY)
    }
  } catch {
    // Ignore storage access errors in restricted private browsing modes
  }
}

/**
 * Client fetch wrapper that preserves the server-signed HMAC sandbox session
 * across cross-site iframe previews (where third-party cookies may be blocked)
 * as well as standard first-party cookie sessions.
 */
export async function demoFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers)
  const stored = getStoredSandboxToken()
  if (stored && !headers.has('X-Sandbox-Session')) {
    headers.set('X-Sandbox-Session', stored)
  }

  const res = await fetch(input, {
    ...init,
    credentials: 'same-origin',
    headers,
  })

  const returnedToken = res.headers.get('X-Sandbox-Session')
  if (returnedToken) {
    setStoredSandboxToken(returnedToken)
  }

  return res
}

import 'server-only'
import { createServerClient, type CookieMethodsServer } from '@supabase/ssr'

export const privateHeaders = {
  'Cache-Control': 'private, no-store, no-cache, max-age=0, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
  'X-Robots-Tag': 'noindex, nofollow',
}

export function sessionClient(cookies: CookieMethodsServer, secure: boolean) {
  const url = process.env.SUPABASE_BASE_URL?.trim()
  const key = process.env.SUPABASE_API_KEY?.trim()
  if (!url?.startsWith('https://') || !key) return null
  return createServerClient(url, key, {
    cookieOptions: { name: 'wolasi-session', path: '/', httpOnly: true, secure, sameSite: 'lax' },
    cookies,
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, cache: 'no-store', signal: AbortSignal.timeout(12000) }),
    },
  })
}

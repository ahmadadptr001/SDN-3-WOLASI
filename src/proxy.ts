import { NextResponse, type NextRequest } from 'next/server'
import { sessionClient, privateHeaders } from '@/lib/dashboard/session'

// Segarkan token pada kunjungan halaman. Hak akses tetap diperiksa di server.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const auth = sessionClient(
    {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, headers) {
        for (const { name, value } of cookies) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options)
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
      },
    },
    request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https',
  )
  if (auth && request.cookies.getAll().some(({ name }) => name.startsWith('wolasi-session'))) {
    await auth.auth.getClaims().catch(() => null)
  }
  for (const [key, value] of Object.entries(privateHeaders)) response.headers.set(key, value)
  return response
}
export const config = { matcher: ['/dashboard/:path*', '/login'] }

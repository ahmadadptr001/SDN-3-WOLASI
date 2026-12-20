import type { Picture } from '@/lib/dashboard/catalog'
export type Outcome = {
  ok: boolean
  status: number
  field?: string
  message: string
  redirect?: string
  picture?: Picture
  id?: string
  revision?: number
  attachment?: string | null
}
export async function send(path: string, body: Record<string, unknown> | FormData): Promise<Outcome> {
  try {
    const form = body instanceof FormData
    const response = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: form ? {} : { 'Content-Type': 'application/json' },
      body: form ? body : JSON.stringify(body),
    })
    const data = await response
      .json()
      .catch(() => ({
        message: response.status === 413 ? 'Berkas terlalu besar.' : 'Permintaan gagal. Coba lagi.',
      }))
    return { ...data, status: response.status, ok: response.ok }
  } catch {
    return { ok: false, status: 0, message: 'Tidak dapat terhubung. Periksa jaringan dan coba lagi.' }
  }
}
export function flash(message: string) {
  try {
    window.sessionStorage.setItem('wolasi-flash', message)
  } catch {}
}

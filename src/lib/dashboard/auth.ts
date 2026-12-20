import 'server-only'
import { cookies, headers } from 'next/headers'
import { sessionClient, privateHeaders } from './session'
import { getSupabase } from '@/lib/supabase'
import { z } from 'zod'

const memberSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  display_name: z.string(),
  role: z.enum(['admin', 'operator']),
  active: z.literal(true),
  change_password: z.boolean(),
})
export type Member = z.infer<typeof memberSchema>
export type Database = NonNullable<ReturnType<typeof getSupabase>>

export async function session(writable = false) {
  const jar = await cookies()
  const requestHeaders = await headers()
  const host = requestHeaders.get('host') || ''
  const secure =
    requestHeaders.get('x-forwarded-proto') === 'https' ||
    (process.env.NODE_ENV === 'production' && !/^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host))
  return sessionClient(
    {
      getAll: () => jar.getAll(),
      setAll(items) {
        if (writable) for (const { name, value, options } of items) jar.set(name, value, options)
      },
    },
    secure,
  )
}
export async function membership(db: Database, id: string) {
  const { data, error } = await db
    .from('wolasi_members')
    .select('id,email,display_name,role,active,change_password')
    .eq('id', id)
    .eq('active', true)
    .maybeSingle()
  if (error) throw Error('Akses pengelola belum siap.')
  const member = memberSchema.safeParse(data)
  return member.success ? member.data : null
}
export async function identify(writable = false) {
  const auth = await session(writable)
  const db = getSupabase('server')
  if (!auth || !db) return null
  const { data, error } = await auth.auth.getUser()
  if (error || !data.user) return null
  const member = await membership(db, data.user.id)
  if (!member || member.email.toLowerCase() !== data.user.email?.toLowerCase()) return null
  return { auth, db, member }
}
export type Identity = NonNullable<Awaited<ReturnType<typeof identify>>>

export function reply(status: number, message: string, extra?: Record<string, unknown>) {
  return Response.json({ message, ...extra }, { status, headers: privateHeaders })
}
export function guard(request: Request, allowFile = false) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')?.toLowerCase()
  const source = request.headers.get('sec-fetch-site')
  const contentType = request.headers.get('content-type')?.split(';')[0].toLowerCase()
  let same = false
  try {
    const url = new URL(origin || '')
    same = url.host.toLowerCase() === host && ['http:', 'https:'].includes(url.protocol)
  } catch {}
  if (!same || (source && source !== 'same-origin'))
    return reply(403, 'Buka kembali dashboard dari situs sekolah.')
  const multipart = allowFile && contentType === 'multipart/form-data'
  if (!multipart && contentType !== 'application/json') return reply(415, 'Jenis permintaan tidak sesuai.')
  if (Number(request.headers.get('content-length')) > (multipart ? 4450000 : 250000))
    return reply(413, 'Ukuran data melebihi batas.')
  return null
}
export async function record(
  { db, member }: Pick<Identity, 'db' | 'member'>,
  section: string,
  action: string,
  label: string,
) {
  const { error } = await db
    .from('wolasi_activity')
    .insert({ actor_id: member.id, section, action, label: label.slice(0, 150) })
  if (error) console.warn('Catatan perubahan belum tersimpan.', error.code)
}

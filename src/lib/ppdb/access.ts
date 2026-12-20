import 'server-only'
import { cookies } from 'next/headers'
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { guard, identify, reply, type Database } from '@/lib/dashboard/auth'
import { InputError } from '@/lib/dashboard/validation'
import { dbIssue, expired, unavailable } from './database'

const cookie = 'wolasi-ppdb'
const digest = (v: string) => createHash('sha256').update(v).digest('hex')
const makeKey = (pin: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(pin, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    )
  })
export async function pinHash(pin: string) {
  const salt = randomBytes(16).toString('hex')
  return salt + '.' + (await makeKey(pin, salt)).toString('hex')
}
export async function matches(pin: string, hash?: string) {
  const [salt, expected] = hash?.split('.') ?? ['0'.repeat(32), '0'.repeat(128)]
  const derived = await makeKey(pin, salt)
  const saved = Buffer.from(expected || '', 'hex')
  return derived.length === saved.length && timingSafeEqual(derived, saved) && Boolean(hash)
}
export const newCode = (year: number) => 'WLS-' + year + '-' + randomBytes(6).toString('hex').toUpperCase()

export function secure(request: Request) {
  return new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https'
}
export function requestGuard(request: Request, file = false) {
  const blocked = guard(request, file)
  if (blocked) return blocked
  if (
    !secure(request) &&
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(request.headers.get('host') ?? '')
  )
    return reply(403, 'Gunakan koneksi HTTPS untuk pendaftaran.')
  if (
    !file &&
    (Number(request.headers.get('content-length')) > 24000 ||
      !request.headers.get('content-type')?.startsWith('application/json'))
  )
    return reply(400, 'Periksa isi formulir.')
  return null
}
export async function throttle(db: Database, scope: string, limit: number) {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) throw unavailable()
  const bucket = createHmac('sha256', key)
    .update('wolasi-ppdb:' + scope)
    .digest('hex')
  const { data, error } = await db.rpc('wolasi_ppdb_allow', { p_bucket: bucket, p_limit: limit })
  dbIssue(error)
  if (data !== true)
    throw new InputError('Terlalu banyak percobaan. Coba lagi dalam 15 menit atau hubungi sekolah.', 429)
}
export function visitor(request: Request) {
  const host =
    request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()
  return host?.slice(0, 80) || 'unknown'
}
const options = (request: Request) => ({
  secure: secure(request),
  httpOnly: true,
  path: '/api/ppdb',
  sameSite: 'strict' as const,
})
export async function openSession(db: Database, id: string, hash: string, request: Request) {
  const jar = await cookies()
  const old = jar.get(cookie)?.value
  const token = randomBytes(32).toString('hex')
  const { data, error } = await db.rpc('wolasi_ppdb_login', {
    p_id: id,
    p_hash: hash,
    p_session: digest(token),
  })
  dbIssue(error)
  if (data !== true) throw expired()
  jar.set(cookie, token, { ...options(request), maxAge: 1200 })
  if (old) await db.from('wolasi_ppdb_sessions').delete().eq('token_hash', digest(old))
}
export async function closeSession(db: Database, request: Request) {
  const jar = await cookies()
  const token = jar.get(cookie)?.value
  jar.set(cookie, '', { ...options(request), maxAge: 0 })
  if (token) {
    const { error } = await db.from('wolasi_ppdb_sessions').delete().eq('token_hash', digest(token))
    dbIssue(error)
  }
}
export async function familyAccess(db: Database, id?: string) {
  const token = (await cookies()).get(cookie)?.value
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw expired()
  const session = digest(token)
  const { data, error } = await db
    .from('wolasi_ppdb_sessions')
    .select('application_id')
    .eq('token_hash', session)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()
  dbIssue(error)
  if (!data || (id && data.application_id !== id)) throw expired()
  return { session, id: data.application_id as string }
}
export async function committee() {
  const viewer = await identify(true)
  if (!viewer) throw new InputError('Silakan masuk ke dashboard.', 401)
  if (viewer.member.change_password)
    throw new InputError('Ganti kata sandi sementara untuk melanjutkan.', 403)
  return viewer
}

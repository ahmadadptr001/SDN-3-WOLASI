import 'server-only'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { type Database, reply } from '@/lib/dashboard/auth'
import { InputError } from '@/lib/dashboard/validation'
import { configuredOrigin } from '@/lib/origin'
import { dbIssue, serverDb, unavailable } from './database'
import { pinHash, throttle, visitor, secure } from './access'

const digest = (v: string) => createHash('sha256').update(v).digest('hex')
const invalid = 'Tautan pemulihan tidak valid, sudah digunakan, atau kedaluwarsa. Ajukan permintaan baru.'

const verificationCookie = 'wolasi-ppdb-cek'
const verificationOptions = (request: Request) => ({
  httpOnly: true,
  secure: secure(request),
  sameSite: 'strict' as const,
  path: '/api/ppdb/keluarga',
})
function signVerification(code: string, deadline: string) {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) throw unavailable()
  return createHmac('sha256', key)
    .update('wolasi-ppdb-cek:' + deadline + ':' + code)
    .digest()
}

// Kuki ini hanya membuka tahap email. Akses data pendaftar tetap memerlukan PIN.
export async function verifyRecoveryCode(db: Database, request: Request, code: string) {
  const jar = await cookies()
  const options = verificationOptions(request)
  jar.set(verificationCookie, '', { ...options, maxAge: 0 })
  await throttle(db, 'verify-code:' + visitor(request), 18)
  const { data, error } = await db.from('wolasi_applications').select('email').eq('code', code).maybeSingle()
  dbIssue(error)
  if (!data)
    return reply(404, 'Nomor pendaftaran tidak ditemukan. Periksa kembali nomor di bukti pendaftaran.')
  if (!data.email)
    return reply(
      409,
      'Nomor ditemukan, tetapi email wali belum tercatat. Hubungi panitia untuk memverifikasi kontak dan menambahkan email.',
    )
  const maxAge = 300
  const deadline = String(Date.now() + maxAge * 1000)
  const proof = signVerification(code, deadline).toString('hex')
  jar.set(verificationCookie, deadline + '.' + proof, { ...options, maxAge })
  return reply(200, 'Nomor pendaftaran ditemukan.')
}

export async function forgotPin(request: Request, code: string, email: string) {
  const jar = await cookies()
  const verified = /^(\d{13})\.([a-f0-9]{64})$/.exec(jar.get(verificationCookie)?.value ?? '')
  if (
    !verified ||
    Number(verified[1]) <= Date.now() ||
    !timingSafeEqual(Buffer.from(verified[2], 'hex'), signVerification(code, verified[1]))
  ) {
    return reply(403, 'Periksa kembali nomor pendaftaran sebelum melanjutkan.')
  }
  const db = serverDb()
  await throttle(db, 'forgot-ip:' + visitor(request), 25)
  await throttle(db, 'forgot-code:' + code, 4)
  const { error } = await db.rpc('wolasi_ppdb_forgot', { p_code: code, p_email: email })
  dbIssue(error)
  jar.set(verificationCookie, '', { ...verificationOptions(request), maxAge: 0 })
  return reply(
    202,
    'Jika nomor dan email sesuai, permintaan akan diperiksa panitia. Tunggu konfirmasi admin atau operator di email wali.',
  )
}

export async function recoverPin(db: Database, request: Request, token: string, pin: string) {
  await throttle(db, 'recover:' + visitor(request), 25)
  const { data, error } = await db.rpc('wolasi_ppdb_redeem', {
    p_hash: digest(token),
    p_pin: await pinHash(pin),
  })
  dbIssue(error)
  if (data !== true) return reply(400, invalid)
  return reply(200, 'PIN berhasil diperbarui. Semua sesi lama berakhir. Masuk dengan PIN baru.')
}

// Tautan publik hanya boleh mengarah ke domain yang ditetapkan pengelola.
function recoveryOrigin(request: Request) {
  try {
    const origin = configuredOrigin()
    if (origin) return { url: origin, local: false }
  } catch {
    throw new InputError('Periksa URL HTTPS situs sekolah di WOLASI_SITE_URL.', 503)
  }
  const local = request.headers.get('origin') ?? ''
  if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(local))
    return { url: local, local: true }
  throw new InputError(
    'Pengelola perlu mengisi WOLASI_SITE_URL dengan URL HTTPS situs sekolah sebelum mengirim tautan.',
    503,
  )
}

type Email = { email: string; subject: string; body: string }
async function sendEmail({ email, subject, body }: Email) {
  const key = process.env.RESEND_API_KEY?.trim()
  const from = process.env.PPDB_EMAIL_FROM?.trim()
  if (!key || !z.email().safeParse(from).success) return false
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Panitia SD Negeri 3 Wolasi <' + from + '>',
        to: [email],
        subject,
        text: body,
      }),
    })
    if (!res.ok) return false
    const result = await res.json()
    return typeof result?.id === 'string' && Boolean(result.id)
  } catch {
    return false
  }
}

export async function decideRecovery(
  db: Database,
  request: Request,
  id: string,
  actor: string,
  approve: boolean,
) {
  const site = recoveryOrigin(request)
  const token = approve ? randomBytes(32).toString('hex') : null
  const { data, error } = await db.rpc('wolasi_ppdb_decide', {
    p_id: id,
    p_actor: actor,
    p_hash: token ? digest(token) : null,
  })
  dbIssue(error)
  const address = z.email().safeParse(data)
  if (!address.success) throw unavailable()
  const manual: Email = {
    email: address.data,
    subject: approve
      ? 'Atur PIN baru untuk pendaftaran SD Negeri 3 Wolasi'
      : 'Hasil pemeriksaan permintaan pemulihan PIN',
    body: [
      'Yth. Orang tua atau wali calon murid,',
      token
        ? 'Panitia SD Negeri 3 Wolasi telah menyetujui pemulihan PIN Anda. Buka tautan berikut untuk membuat PIN baru dengan tepat 8 angka. Tautan hanya bisa digunakan sekali dalam 30 menit sejak persetujuan.'
        : 'Panitia SD Negeri 3 Wolasi belum dapat menyetujui pemulihan PIN ini. Tautan sebelumnya sudah tidak berlaku. Hubungi panitia melalui kontak resmi sekolah untuk memeriksa kembali identitas wali.',
      ...(token ? [site.url + '/ppdb/pulihkan#token=' + token] : []),
      'Jangan bagikan PIN atau tautan pemulihan kepada siapa pun. Jika Anda tidak mengajukan permintaan ini, hubungi sekolah.',
      'Panitia Penerimaan Murid Baru\nSD Negeri 3 Wolasi',
    ].join('\n\n'),
  }
  if (!site.local && (await sendEmail(manual)))
    return reply(200, 'Keputusan tersimpan. Email konfirmasi telah diteruskan ke layanan pengiriman.')
  const hint =
    site.local && approve
      ? 'Tautan uji hanya bisa dibuka di perangkat ini. Isi WOLASI_SITE_URL sebelum digunakan oleh keluarga.'
      : 'Kirim pesan melalui aplikasi email Anda ke alamat wali terdaftar.'
  return reply(200, 'Keputusan tersimpan. Email belum terkirim. ' + hint, { manual })
}

import 'server-only'
import { z } from 'zod'
import { dateToday } from '@/lib/dashboard/catalog'
import { relationships, trackKeys } from './model'

const id = z.uuid()
const version = z.int().positive()
const sentence = (n: number, min = 2) =>
  z
    .string()
    .trim()
    .min(min)
    .max(n)
    .refine((s) => !/[<>]/.test(s) && !s.includes('\u0000'))
const label = sentence(120).refine((s) => /\p{L}/u.test(s) && !/[0-9]{6,}/.test(s))
const pin = z.string().regex(/^[0-9]{8}$/)
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^WLS-\d{4}-[A-F0-9]{12}$/)
const email = z.string().trim().toLowerCase().max(254).pipe(z.email())
const newPin = pin.refine(
  (v) => !(/^(\d)\1+$/.test(v) || '01234567890123456789'.includes(v) || '98765432109876543210'.includes(v)),
)
const phone = z
  .string()
  .trim()
  .max(30)
  .transform((s) =>
    s
      .replace(/[()\s-]/g, '')
      .replace(/^\+62/, '62')
      .replace(/^0/, '62'),
  )
  .pipe(z.string().regex(/^62[1-9]\d{7,12}$/))
const date = z.iso.date()
const track = z.enum(trackKeys)
const kind = z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/)
const family = z.strictObject({
  child_name: label,
  birth_place: sentence(90),
  birth_date: date.refine((value) => value >= '1900-01-01' && value < dateToday()),
  gender: z.enum(['L', 'P']),
  address: sentence(450, 8).refine((s) => !/[0-9]{12,}/.test(s)),
  guardian_name: label,
  relationship: z.enum(relationships),
  phone,
  email,
})
const period = z
  .strictObject({
    year: z.int().min(2020).max(2200),
    name: sentence(70, 1),
    enabled: z.boolean(),
    opens_on: date,
    closes_on: date,
    correct_until: date,
    announce_on: date.nullable(),
    enroll_until: date.nullable(),
    capacity: z.int().min(1).max(5000),
    tracks: z.array(track).min(1).max(3),
    requirements: z
      .array(z.strictObject({ key: kind, label: sentence(145), track: z.union([track, z.literal('all')]) }))
      .min(1)
      .max(12),
    instructions: sentence(1800, 0),
  })
  .superRefine((v, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (
      v.opens_on > v.closes_on ||
      v.closes_on > v.correct_until ||
      (v.announce_on && v.announce_on < v.correct_until) ||
      (v.enroll_until && v.enroll_until < (v.announce_on || v.correct_until))
    )
      issue('Urutkan tanggal buka, tutup, perbaikan, pengumuman, dan daftar ulang.')
    if (
      new Set(v.tracks).size !== v.tracks.length ||
      new Set(v.requirements.map((r) => r.key)).size !== v.requirements.length
    )
      issue('Jalur atau jenis berkas tidak boleh sama.')
    if (v.tracks.some((t) => !v.requirements.some((r) => r.track === t || r.track === 'all')))
      issue('Setiap jalur harus memiliki setidaknya satu berkas wajib.')
  })
const ref = { id, revision: version }
export const familyActions = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('create'),
    period: id,
    periodRevision: version,
    track,
    family,
    pin: newPin,
    consent: z.literal(true),
  }),
  z.strictObject({ action: z.literal('login'), code, pin }),
  z.strictObject({ action: z.literal('verify_code'), code }),
  z.strictObject({ action: z.literal('forgot'), code, email }),
  z.strictObject({ action: z.literal('recover'), token: z.string().regex(/^[a-f0-9]{64}$/), pin: newPin }),
  z.strictObject({ action: z.literal('session'), id: id.optional() }),
  z.strictObject({ action: z.literal('logout'), id: id.optional() }),
  z.strictObject({
    action: z.literal('family'),
    ...ref,
    family: family.extend({ email: email.or(z.literal('')) }),
  }),
  z.strictObject({ action: z.literal('withdraw'), ...ref, pin }),
  z.strictObject({ action: z.literal('pin'), ...ref, previous: pin, pin: newPin }),
  z.strictObject({ action: z.literal('submit'), ...ref, confirm: z.literal(true) }),
])
export const fileRequest = z.strictObject({ id, revision: z.coerce.number().int().positive(), kind })
const note = sentence(600, 0)
export const staffActions = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('period'), id: id.optional(), revision: version.optional(), period }),
  z.strictObject({ action: z.literal('enable'), ...ref, enabled: z.boolean() }),
  z.strictObject({ action: z.literal('delete_period'), ...ref, confirmed: z.literal(true) }),
  z.strictObject({
    action: z.literal('review'),
    ...ref,
    file: id,
    status: z.enum(['valid', 'invalid']),
    note,
  }),
  z.strictObject({
    action: z.enum(['return', 'verify', 'accept', 'reserve', 'reject', 'enroll', 'reopen', 'cancel']),
    ...ref,
    note,
    confirmed: z.literal(true),
  }),
  z.strictObject({ action: z.enum(['approve_recovery', 'deny_recovery']), id, confirmed: z.literal(true) }),
  z.strictObject({ action: z.literal('link_email'), ...ref, email, confirmed: z.literal(true) }),
  z.strictObject({ action: z.literal('purge'), ...ref, confirmed: z.literal(true) }),
])
export type FamilyAction = z.infer<typeof familyActions>
export type StaffAction = z.infer<typeof staffActions>
export function issueText(error: z.ZodError) {
  const issue = error.issues[0]
  if (issue.code === 'custom' && issue.path.length === 1 && issue.path[0] === 'period') return issue.message
  if (issue.path.includes('pin') || issue.path.includes('previous'))
    return 'PIN harus tepat 8 angka. Hindari urutan atau angka yang sama semua.'
  if (issue.path.includes('email')) return 'Masukkan alamat email wali yang valid.'
  if (issue.path.includes('token')) return 'Tautan pemulihan tidak valid. Ajukan permintaan baru.'
  if (issue.path.includes('phone')) return 'Periksa nomor telepon wali. Gunakan awalan 0 atau +62.'
  if (issue.path.includes('birth_date')) return 'Periksa kembali tanggal lahir calon murid.'
  if (issue.path.includes('address')) return 'Isi alamat domisili dengan lengkap tanpa nomor identitas.'
  if (issue.path.includes('code')) return 'Periksa format nomor pendaftaran di bukti pendaftaran.'
  if (issue.path.includes('period'))
    return 'Lengkapi tahun, tanggal, kuota, jalur, dan daftar berkas yang disyaratkan.'
  return 'Periksa kembali kelengkapan dan format isian.'
}

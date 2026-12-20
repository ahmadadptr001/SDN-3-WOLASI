import 'server-only'
import { z } from 'zod'
import type { Field, Row, Value } from './catalog'

export class InputError extends Error {
  constructor(
    message: string,
    public status = 400,
    public field?: string,
  ) {
    super(message)
  }
}
export const assetPattern = /^(?:unggah|dok)-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
const imageId = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(120)
export const actionSchema = z.object({
  action: z.enum(['save', 'delete', 'toggle']),
  id: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .max(120)
    .optional(),
  values: z.record(z.string(), z.unknown()).default({}),
  revision: z.number().int().positive().optional(),
})
export type Action = z.infer<typeof actionSchema>
const clean = z.string().trim().min(1).max(5000)
const https = z
  .url({ protocol: /^https$/ })
  .max(1800)
  .refine((value) => {
    try {
      const u = new URL(value)
      return value.startsWith('https://') && !u.username && !u.password && Boolean(u.hostname)
    } catch {
      return false
    }
  })
function validate(field: Field, input: unknown): Value {
  const { label, name, kind, optional } = field
  function fail(reason: string): never {
    throw new InputError(label + ' ' + reason, 400, name)
  }
  if (kind === 'toggle') {
    if (typeof input !== 'boolean') fail('harus dipilih.')
    return input
  }
  if (kind === 'links' && (!input || (Array.isArray(input) && input.length === 0))) return []
  if (input == null || (typeof input === 'string' && !input.trim())) {
    if (optional) return null
    fail('perlu diisi.')
  }
  if (kind === 'number') {
    const num = typeof input === 'string' ? Number(input) : input
    if (
      typeof num !== 'number' ||
      !Number.isFinite(num) ||
      (!field.fractional && !Number.isInteger(num)) ||
      num < (field.min ?? 0) ||
      num > (field.max ?? 9999)
    )
      fail('harus berupa angka antara ' + field.min + ' dan ' + field.max + '.')
    return num
  }
  if (
    kind === 'links' ||
    kind === 'sections' ||
    kind === 'timeline' ||
    kind === 'lines' ||
    kind === 'slides'
  ) {
    const schema =
      kind === 'slides'
        ? imageId
        : kind === 'lines'
          ? clean
          : kind === 'links'
            ? z.tuple([clean, https])
            : kind === 'sections'
              ? z.tuple([clean, clean])
              : z.tuple([clean, clean, clean])
    const result = z
      .array(schema)
      .min(1)
      .max(kind === 'slides' ? 6 : (field.max ?? 40))
      .safeParse(input)
    if (!result.success)
      fail(
        kind === 'links' ? 'memerlukan nama dan tautan HTTPS yang lengkap.' : 'perlu diisi dengan lengkap.',
      )
    if (name === 'social' && result.data.some((row) => row[0].length > 50))
      fail('memerlukan nama kanal hingga 50 karakter.')
    if (kind === 'slides' && new Set(result.data).size < result.data.length)
      fail('tidak boleh memuat gambar yang sama dua kali.')
    return result.data as string[] | string[][]
  }
  if (kind === 'body') {
    const format = Array.isArray(input)
      ? input
      : typeof input === 'string'
        ? input.split(/\r?\n\s*\r?\n/)
        : []
    const parts = z.array(z.string().trim().min(1).max(45000)).min(1).max(350).safeParse(format)
    if (!parts.success || parts.data.join('\n\n').length > (field.max || 45000))
      fail('perlu diisi dan tidak boleh melebihi batas panjang teks.')
    return parts.data
  }
  if (typeof input !== 'string') fail('tidak sesuai.')
  const text = kind === 'password' ? input : input.trim()
  if (text.includes('\u0000')) fail('berisi karakter yang tidak didukung.')
  if (text.length > (field.max ?? (kind === 'url' ? 1800 : 250))) fail('terlalu panjang.')
  if (kind === 'password' && (text.trim().length < 12 || Buffer.byteLength(text) > 72))
    fail('memerlukan minimal 12 karakter dan maksimal 72 byte.')
  if (kind === 'slug' && !imageId.safeParse(text).success)
    fail('hanya boleh memakai huruf kecil, angka, dan tanda hubung antar kata.')
  if (kind === 'image' && !imageId.safeParse(text).success) fail('tidak dikenali.')
  if (kind === 'pdf' && (!assetPattern.test(text) || !text.startsWith('dok-'))) fail('tidak dikenali.')
  if (kind === 'url' && !https.safeParse(text).success) fail('harus berupa tautan HTTPS yang valid.')
  if (kind === 'email' && !z.email().safeParse(text).success) fail('belum valid.')
  if (kind === 'date' && !z.iso.date().safeParse(text).success) fail('belum sesuai.')
  if (kind === 'tel' && (!/^\+?[\d -]+$/.test(text) || !/^\d{6,16}$/.test(text.replace(/\D/g, ''))))
    fail('harus berisi 6–16 angka.')
  if (kind === 'select' && !field.choices?.some(([value]) => value === text)) fail('belum sesuai.')
  return kind === 'email' ? text.toLowerCase() : text
}
export function valuesFor(fields: Field[], values: Record<string, unknown>): Row {
  const record: Row = {}
  for (const field of fields) {
    if (field.fixed) continue
    record[field.name] = validate(field, values[field.name])
  }
  return record
}
export function statistics(values: Record<string, unknown>, data: Row) {
  const counts = z.array(z.number().int().min(0).max(9999)).length(6)
  const students = counts.safeParse(values.students)
  const groups = counts.safeParse(values.groups)
  if (!students.success || !groups.success)
    throw new InputError('Lengkapi data murid dan rombongan belajar untuk kelas I hingga VI.')
  if (Number(data.teachers) < Math.max(Number(data.certified), Number(data.graduates)))
    throw new InputError('Guru bersertifikat dan lulusan S1 tidak boleh melebihi jumlah guru.')
  return { ...data, students: students.data, groups: groups.data }
}
export function dbError(code: string): never {
  if (code === '23505')
    throw new InputError('Data dengan alamat halaman, akun, atau tahun tersebut sudah ada.', 409)
  if (code === '23503')
    throw new InputError(
      'Gambar ini masih digunakan di konten lain atau tidak tersedia. Periksa pilihan gambar.',
      409,
    )
  if (code === '23514')
    throw new InputError(
      'Periksa kembali isian. Perubahan harus menyisakan satu admin aktif dan satu data akreditasi.',
      409,
    )
  if (code === 'PGRST116')
    throw new InputError('Data berubah atau tidak ditemukan. Muat ulang halaman sebelum melanjutkan.', 409)
  throw new InputError('Perubahan belum tersimpan. Coba ulangi beberapa saat lagi.', 503)
}

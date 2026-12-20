import 'server-only'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import type { Database } from '@/lib/dashboard/auth'
import { InputError } from '@/lib/dashboard/validation'
import { maxFileBytes } from './model'
import { dbIssue, unavailable } from './database'

export const admissionsBucket = 'wolasi-ppdb'

async function prepare(file: File) {
  if (file.size < 1 || file.size > maxFileBytes)
    throw new InputError('Pilih berkas berukuran maksimum 4 MB.', 413)
  const bytes = Buffer.from(await file.arrayBuffer())
  if (file.type === 'application/pdf') {
    try {
      if (
        !bytes.subarray(0, 5).equals(Buffer.from('%PDF-')) ||
        !bytes.subarray(-1024).includes(Buffer.from('%%EOF'))
      )
        throw Error()
      const { PDFDocument, PDFDict } = await import('pdf-lib')
      const pdf = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true })
      if (pdf.isEncrypted || pdf.getPageCount() < 1 || pdf.getPageCount() > 20) throw Error()
      // Dokumen statis saja. Jangan menerima aksi, skrip, atau berkas yang tertanam.
      for (const [, item] of pdf.context.enumerateIndirectObjects()) {
        if (
          item instanceof PDFDict &&
          /\/(JavaScript|JS|AA|OpenAction|Launch|RichMedia|EmbeddedFiles?|FileAttachment|XFA|SubmitForm|ImportData)\b/.test(
            item.toString(),
          )
        )
          throw Error()
      }
      return { bytes, mime: 'application/pdf', ext: 'pdf' }
    } catch {
      throw new InputError('Gunakan PDF biasa, maksimal 20 halaman, tanpa sandi, skrip, atau lampiran lain.')
    }
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new InputError('Gunakan foto JPG, PNG, WebP, atau PDF.')
  try {
    const image = sharp(bytes, { limitInputPixels: 35000000, failOn: 'error' })
    const meta = await image.metadata()
    if (!['jpeg', 'png', 'webp'].includes(meta.format) || (meta.pages ?? 1) > 1) throw Error()
    const clean = await image
      .rotate()
      .resize({ width: 2600, height: 2600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88, effort: 4 })
      .toBuffer()
    if (clean.length > maxFileBytes) throw Error()
    return { bytes: clean, mime: 'image/webp', ext: 'webp' }
  } catch {
    throw new InputError('Gambar belum dapat dibaca. Coba JPG, PNG, atau WebP di bawah 35 megapiksel.')
  }
}
export async function storeDocument(db: Database, file: File, id: string) {
  const { bytes, mime, ext } = await prepare(file)
  const object_path = id + '/' + randomUUID() + '.' + ext
  const { error } = await db.storage
    .from(admissionsBucket)
    .upload(object_path, bytes, { contentType: mime, cacheControl: '0', upsert: false })
  if (error) throw unavailable()
  return { object_path, mime, size_bytes: bytes.length }
}
export async function abandonDocument(db: Database, path: string) {
  // Saat respons transaksi terlambat, jangan hapus berkas yang sudah terhubung.
  const res = await db.from('wolasi_ppdb_files').select('id').eq('object_path', path).maybeSingle()
  if (res.error || res.data) return
  const { error } = await db
    .from('wolasi_ppdb_cleanup')
    .upsert({ object_path: path }, { onConflict: 'object_path' })
  dbIssue(error)
}
export async function clearDocuments(db: Database) {
  try {
    const pending = await db.from('wolasi_ppdb_cleanup').select('object_path').order('created_at').limit(50)
    if (pending.error) return false
    if (!pending.data.length) return true
    const paths = pending.data.map((item) => item.object_path as string)
    const linked = await db.from('wolasi_ppdb_files').select('object_path').in('object_path', paths)
    if (linked.error) return false
    const removed = paths.filter((path) => !linked.data.some((item) => item.object_path === path))
    if (removed.length) {
      const result = await db.storage.from(admissionsBucket).remove(removed)
      if (result.error) return false
    }
    const result = await db.from('wolasi_ppdb_cleanup').delete().in('object_path', paths)
    return !result.error && paths.length < 50
  } catch {
    return false
  }
}

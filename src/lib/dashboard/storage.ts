import 'server-only'
import sharp from 'sharp'
import { randomUUID } from 'node:crypto'
import { pageContent, pageImages, pageTitles, type PageKey } from '@/lib/pages'
import { type Database } from './auth'
import { InputError, assetPattern, dbError } from './validation'
import type { Row } from './catalog'

const maxSize = 4194304
export const bucket = 'wolasi-media'
export function storagePath(id: string) {
  return id.startsWith('dok-') ? 'documents/' + id + '.pdf' : 'images/' + id + '.webp'
}
export async function removeUpload(db: Database, id: string) {
  if (!assetPattern.test(id)) return
  const { error } = await db.storage.from(bucket).remove([storagePath(id)])
  if (error) console.warn('Berkas lepas belum dapat dibersihkan dari penyimpanan privat.')
}
async function saveFile(db: Database, bytes: Buffer, document: boolean) {
  if (bytes.length > maxSize)
    throw new InputError('Hasil berkas melebihi 4 MB. Kecilkan ukurannya lalu coba lagi.', 413)
  const id = (document ? 'dok-' : 'unggah-') + randomUUID()
  const { error } = await db.storage.from(bucket).upload(storagePath(id), bytes, {
    contentType: document ? 'application/pdf' : 'image/webp',
    upsert: false,
    cacheControl: '0',
  })
  if (error)
    throw new InputError('Unggahan belum tersimpan. Periksa koneksi ke penyimpanan dan coba lagi.', 503)
  return id
}
async function readUpload(file: File) {
  if (!file.size || file.size > maxSize) throw new InputError('Pilih berkas berukuran maksimum 4 MB.', 413)
  return Buffer.from(await file.arrayBuffer())
}
export async function savePDF(db: Database, file: File) {
  const bytes = await readUpload(file)
  if (
    file.type !== 'application/pdf' ||
    !bytes.subarray(0, 5).equals(Buffer.from('%PDF-')) ||
    !bytes.subarray(-1024).includes(Buffer.from('%%EOF'))
  )
    throw new InputError('Pilih dokumen PDF yang valid.')
  return saveFile(db, bytes, true)
}
export async function savePhotoFile(db: Database, file: File, teacher = false) {
  const bytes = await readUpload(file)
  if (!['image/png', 'image/webp', 'image/jpeg'].includes(file.type))
    throw new InputError('Pilih gambar JPG, PNG, atau WebP.')
  let encoded: Buffer
  try {
    const photo = sharp(bytes, { limitInputPixels: 35000000, failOn: 'error' })
    const metadata = await photo.metadata()
    if (!['png', 'jpeg', 'webp'].includes(metadata.format) || (metadata.pages ?? 1) > 1) throw Error()
    const size = teacher ? Math.min(960, metadata.width, metadata.height) : 2200
    encoded = await photo
      .rotate()
      .resize({ width: size, height: size, fit: teacher ? 'cover' : 'inside', withoutEnlargement: true })
      .webp({ quality: 84, effort: 4 })
      .toBuffer()
  } catch {
    throw new InputError('Gambar gagal dibaca. Gunakan JPG, PNG, atau WebP diam di bawah 35 megapiksel.')
  }
  return saveFile(db, encoded, false)
}
type ContentPhoto = {
  section: 'guru' | 'fasilitas'
  label: string
  illustration: boolean
}

export async function savePhoto(db: Database, file: File, content?: ContentPhoto) {
  const teacher = content?.section === 'guru'
  const image = await savePhotoFile(db, file, teacher)
  const filename =
    file.name
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.[a-zA-Z0-9]+$/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/[<>\x00-\x1F]/g, '')
      .trim()
      .slice(0, 150) || 'Gambar sekolah'
  const title = content ? ('Foto ' + content.label).slice(0, 160) : filename
  const result = await db
    .from('wolasi_gallery')
    .insert({
      image,
      title,
      category: teacher ? 'Guru dan staf' : content ? 'Fasilitas' : 'Sekolah',
      alt: teacher ? 'Potret ' + content.label : title,
      position: 100,
      is_illustration: content?.illustration ?? false,
      published: false,
    })
    .select('*')
    .single()
  if (result.error) {
    await removeUpload(db, image)
    dbError(result.error.code)
  }
  return result.data as Row
}
export async function verifyPageImages(db: Database, content: Row) {
  const ids = [...new Set(pageImages(content))]
  if (!ids.length) return
  const { data, error } = await db.from('wolasi_gallery').select('image').in('image', ids)
  if (error) dbError(error.code)
  if (data?.length !== ids.length)
    throw new InputError('Salah satu gambar tidak ada di pustaka. Pilih gambar lain.', 409)
}
export async function validateRemoval(db: Database, id: string) {
  const [links, team] = await Promise.all([
    db.from('wolasi_pages').select('slug,content'),
    db.from('wolasi_team').select('id').eq('image', id).limit(1),
  ])
  if (links.error || team.error) throw new InputError('Belum bisa memeriksa pemakaian gambar.', 503)
  if (team.data.length) throw new InputError('Gambar masih digunakan pada direktori guru dan staf.', 409)
  const pages = Object.fromEntries(links.data.map((row) => [row.slug, row.content]))
  for (const key of Object.keys(pageTitles) as PageKey[]) {
    if (pageImages(pageContent(pages, key)).includes(id))
      throw new InputError(
        'Gambar masih digunakan di halaman ' +
          pageTitles[key] +
          '. Ganti gambar pada halaman itu terlebih dahulu.',
        409,
      )
  }
}

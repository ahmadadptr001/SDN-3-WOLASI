import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_BASE_URL?.trim()
const secret = process.env.SUPABASE_SECRET_KEY?.trim()
if (!url?.startsWith('https://') || !secret) throw Error('Isi koneksi server Supabase online')
const { storage } = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
const names = ['wolasi-media', 'wolasi-ppdb']
const buckets = await storage.listBuckets()
if (buckets.error) throw Error('Gagal mengakses Storage')
for (const name of names) {
  if (!buckets.data.some((item) => item.name === name)) {
    const { error } = await storage.createBucket(name, {
      public: false,
      fileSizeLimit: 4194304,
      allowedMimeTypes: ['image/webp', 'application/pdf'],
    })
    if (error) throw Error('Gagal membuat tempat penyimpanan')
  }
  const { data, error } = await storage.getBucket(name)
  if (
    error ||
    !data ||
    data.public ||
    Number(data.file_size_limit) !== 4194304 ||
    !data.allowed_mime_types?.includes('image/webp') ||
    !data.allowed_mime_types?.includes('application/pdf') ||
    data.allowed_mime_types?.length !== 2
  )
    throw Error('Periksa pembatasan Storage ' + name)
  console.log('Storage ' + name + ' siap · privat · WebP dan PDF · maksimum 4 MiB')
}

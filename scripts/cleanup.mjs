import { createClient } from '@supabase/supabase-js'

// Hanya proses antrean dari penggantian berkas dan penghapusan arsip oleh admin.
const url = process.env.SUPABASE_BASE_URL?.trim()
const key = process.env.SUPABASE_SECRET_KEY?.trim()
if (!url?.startsWith('https://') || !key) throw Error('Isi koneksi server Supabase online.')
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const queue = 'wolasi_ppdb_cleanup'
const apply = process.argv.includes('--apply')
const { count, error } = await db.from(queue).select('object_path', { head: true, count: 'exact' })
if (error || count === null) throw Error('Antrean pembersihan berkas belum dapat dibuka.')
console.log('Jumlah berkas dalam antrean', count)
if (!apply) {
  if (count) console.log('Gunakan npm run db:cleanup -- --apply untuk memproses antrean.')
} else {
  let processed = 0
  let removed = 0
  while (processed < count) {
    const pending = await db
      .from(queue)
      .select('object_path')
      .order('created_at')
      .limit(Math.min(50, count - processed))
    if (pending.error) throw Error('Antrean belum dapat dibaca. Coba kembali.')
    if (!pending.data.length) break
    const paths = pending.data.map((row) => row.object_path)
    if (paths.some((path) => !/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(webp|pdf)$/.test(path)))
      throw Error('Lokasi berkas tidak sesuai dengan penyimpanan PPDB.')
    const active = await db.from('wolasi_ppdb_files').select('object_path').in('object_path', paths)
    if (active.error) throw Error('Keterkaitan berkas belum bisa dipastikan.')
    const detached = paths.filter((path) => !active.data.some((row) => row.object_path === path))
    if (detached.length) {
      const result = await db.storage.from('wolasi-ppdb').remove(detached)
      if (result.error) throw Error('Penyimpanan tidak merespons. Antrean disimpan untuk dicoba kembali.')
      removed += detached.length
    }
    const done = await db.from(queue).delete().in('object_path', paths)
    if (done.error) throw Error('Jalankan kembali untuk mencatat pembersihan.')
    processed += paths.length
  }
  console.log('Antrean diproses', processed, '· Berkas terlepas', removed)
}

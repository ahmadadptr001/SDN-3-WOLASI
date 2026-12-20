import { createClient } from '@supabase/supabase-js'
import assert from 'node:assert/strict'

const { SUPABASE_BASE_URL: url, SUPABASE_API_KEY: key } = process.env
assert.ok(url?.startsWith('https://') && key, 'Isi konfigurasi Supabase online terlebih dahulu.')
const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
const { data, error } = await db.rpc('wolasi_site', {}, { get: true })
assert.ok(!error, 'Koneksi atau skema Supabase belum siap. Kode ' + (error?.code ?? '-'))
assert.equal(data?.school?.npsn, '40402013')
assert.equal(data.school.students?.length, 6)
assert.equal(data.school.groups?.length, 6)
assert.ok(
  Array.isArray(data.works) && data.pages && typeof data.pages === 'object',
  'Jalankan dashboard.sql terlebih dahulu',
)
for (const table of [
  'wolasi_members',
  'wolasi_activity',
  'wolasi_ppdb_periods',
  'wolasi_applications',
  'wolasi_ppdb_files',
  'wolasi_ppdb_events',
  'wolasi_ppdb_limits',
  'wolasi_ppdb_cleanup',
  'wolasi_ppdb_sessions',
  'wolasi_ppdb_recoveries',
]) {
  const read = await db.from(table).select('*', { head: true }).limit(1)
  assert.ok(read.status === 401 || read.status === 403, 'Periksa izin ' + table)
}
const privateWelcome = await db
  .from('wolasi_school')
  .select('principal_name,principal_image,welcome_message')
  .limit(1)
assert.equal(privateWelcome.error?.code, '42501', 'Periksa hak akses kolom sambutan')
if (!data.school.show_welcome)
  assert.ok(['principal_name', 'principal_image', 'welcome_message'].every((k) => data.school[k] === null))
const blocked = await db.from('wolasi_inbox').select('id').limit(1)
assert.ok(blocked.error?.code === '42501' || blocked.data?.length === 0, 'Periksa RLS kotak masuk')
console.log('Supabase terhubung ke NPSN', data.school.npsn)
console.log({
  fasilitas: data.facilities.length,
  karya: data.works.length,
  berita: data.posts.length,
  galeri: data.gallery.length,
  riwayat_akreditasi: data.accreditations.length,
  akses_pesan_publik: 'dibatasi',
})

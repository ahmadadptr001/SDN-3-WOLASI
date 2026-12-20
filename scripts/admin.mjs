import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'

const {
  SUPABASE_BASE_URL: url,
  SUPABASE_SECRET_KEY: secret,
  WOLASI_ADMIN_EMAIL: rawEmail,
  WOLASI_ADMIN_PASSWORD: password,
} = process.env
const email = rawEmail?.trim().toLowerCase()
function stop(message) {
  throw new Error(message)
}
async function bootstrap() {
  if (!url?.startsWith('https://') || !secret) stop('Rincian server Supabase belum tersedia.')
  const db = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const result = await db
    .from('wolasi_members')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin')
    .eq('active', true)
  if (result.error) stop('Tabel akun belum dapat diakses. Periksa pemasangan dashboard.')
  if (result.count > 0) {
    console.log('Sudah ada admin aktif. Kelola akun lain melalui dashboard.')
    return
  }
  if (!email || !password) stop('Isi WOLASI_ADMIN_EMAIL dan WOLASI_ADMIN_PASSWORD di .env.local.')
  if (!z.email().max(200).safeParse(email).success) stop('Format email admin belum sesuai.')
  if (!password.trim() || Buffer.byteLength(password) > 72)
    stop('Periksa kata sandi. Panjangnya maksimum 72 byte.')
  if (password.trim().length < 12)
    console.warn('Saran keamanan: gunakan 12 karakter atau lebih. Kebijakan Supabase tetap berlaku.')
  if (!process.argv.includes('--create')) {
    console.log('Konfigurasi admin pertama siap.')
    return
  }
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true })
  if (error || !data.user)
    stop(
      'Gagal membuat akun baru. Periksa email, kebijakan sandi, atau akun ganda di Supabase Auth. Kode ' +
        (error?.code || '-'),
    )
  const { error: memberError } = await db
    .from('wolasi_members')
    .insert({
      id: data.user.id,
      display_name: 'Admin Sekolah',
      email,
      role: 'admin',
      active: true,
      change_password: false,
    })
  if (memberError) {
    const cleanup = await db.auth.admin.deleteUser(data.user.id)
    stop(
      cleanup.error
        ? 'Periksa akun Auth yang baru dibuat. Akses belum diberikan.'
        : 'Pembuatan akun dibatalkan karena izin admin gagal disimpan.',
    )
  }
  console.log(
    'Admin sekolah aktif. Hapus isi WOLASI_ADMIN_EMAIL dan WOLASI_ADMIN_PASSWORD dari berkas konfigurasi jika sudah tersimpan di pengelola sandi.',
  )
}
bootstrap().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})

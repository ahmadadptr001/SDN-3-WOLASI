import { z } from 'zod'
import { session, guard, identify, reply, membership, record } from '@/lib/dashboard/auth'
import { getSupabase } from '@/lib/supabase'

const login = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(200)),
  password: z.string().min(1).max(200),
})
const password = z.string().refine((p) => p.trim().length >= 12 && Buffer.byteLength(p) <= 72)
const modification = z
  .object({ password: z.string().min(1).max(200), next: password })
  .refine((v) => v.next !== v.password)
const invalid = () => reply(401, 'Email atau kata sandi keliru, atau akun belum memiliki akses.')
const unavailable = () => reply(503, 'Layanan akun belum tersedia. Coba lagi sebentar.')
export async function POST(request: Request) {
  const blocked = guard(request)
  if (blocked) return blocked
  const body = await request.json().catch(() => null)
  try {
    if (body?.action === 'keluar') {
      const auth = await session(true)
      if (!auth) return unavailable()
      const { error } = await auth.auth.signOut({ scope: 'local' })
      if (error) return unavailable()
      return reply(200, 'Anda sudah keluar.')
    }
    if (body?.action === 'masuk') {
      const parsed = login.safeParse(body)
      if (!parsed.success) return invalid()
      const auth = await session(true)
      const db = getSupabase('server')
      if (!auth || !db) return unavailable()
      const { data, error } = await auth.auth.signInWithPassword(parsed.data)
      if (error?.status === 429) return reply(429, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.')
      if (error && (!error.status || error.status >= 500)) return unavailable()
      if (error || !data.user) return invalid()
      const member = await membership(db, data.user.id)
      if (!member || member.email.toLowerCase() !== data.user.email?.toLowerCase()) {
        await auth.auth.signOut({ scope: 'local' })
        return invalid()
      }
      return reply(200, 'Berhasil masuk.', {
        redirect: member.change_password ? '/dashboard/akun' : '/dashboard',
      })
    }
    if (body?.action === 'sandi') {
      const viewer = await identify(true)
      if (!viewer) return reply(401, 'Masuk kembali untuk melanjutkan.')
      const parsed = modification.safeParse(body)
      if (!parsed.success)
        return reply(400, 'Gunakan kata sandi baru yang berbeda, minimal 12 karakter dan maksimal 72 byte.')
      const { auth, db, member } = viewer
      const verified = await auth.auth.signInWithPassword({
        email: member.email,
        password: parsed.data.password,
      })
      if (verified.error || verified.data.user?.id !== member.id)
        return reply(400, 'Kata sandi saat ini tidak cocok. Periksa lalu coba lagi.')
      const { error } = await auth.auth.updateUser({ password: parsed.data.next })
      if (error)
        return reply(400, 'Kata sandi belum diperbarui. Gunakan sandi yang lebih kuat dan coba lagi.')
      const result = await db.from('wolasi_members').update({ change_password: false }).eq('id', member.id)
      if (result.error)
        return reply(503, 'Kata sandi sudah berubah. Masuk dengan sandi baru lalu hubungi admin.')
      await record(viewer, 'akun', 'Mengubah', 'Kata sandi sendiri')
      return reply(200, 'Kata sandi berhasil diperbarui.', {
        redirect: member.change_password ? '/dashboard' : undefined,
      })
    }
    if (body?.action === 'nama') {
      const viewer = await identify(true)
      if (!viewer || viewer.member.change_password) return reply(401, 'Masuk kembali untuk melanjutkan.')
      const name = z.string().trim().min(1).max(90).safeParse(body.display_name)
      if (!name.success) return reply(400, 'Isi nama tampilan terlebih dahulu.')
      const { error } = await viewer.db
        .from('wolasi_members')
        .update({ display_name: name.data })
        .eq('id', viewer.member.id)
      if (error) return unavailable()
      await record(viewer, 'akun', 'Mengubah', 'Nama tampilan sendiri')
      return reply(200, 'Nama tampilan berhasil disimpan.')
    }
    return reply(400, 'Permintaan tidak dikenal.')
  } catch {
    return unavailable()
  }
}

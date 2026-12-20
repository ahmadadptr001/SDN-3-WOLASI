import { guard, identify, reply, record } from '@/lib/dashboard/auth'
import { savePhoto } from '@/lib/dashboard/storage'
import { InputError } from '@/lib/dashboard/validation'
export async function POST(request: Request) {
  const blocked = guard(request, true)
  if (blocked) return blocked
  try {
    const viewer = await identify(true)
    if (!viewer) return reply(401, 'Masuk kembali untuk melanjutkan.')
    if (viewer.member.change_password) return reply(403, 'Ganti kata sandi sementara sebelum mengunggah.')
    const form = await request.formData().catch(() => null)
    const file = form?.get('image')
    if (!(file instanceof File)) return reply(400, 'Pilih satu gambar.')
    const picture = await savePhoto(viewer.db, file)
    await record(viewer, 'galeri', 'Mengunggah', 'Gambar baru')
    return reply(201, 'Gambar disimpan di pustaka.', { picture })
  } catch (error) {
    if (error instanceof InputError) return reply(error.status, error.message)
    return reply(503, 'Gambar gagal diunggah. Coba lagi.')
  }
}

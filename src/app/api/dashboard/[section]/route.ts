import { revalidatePath, revalidateTag } from 'next/cache'
import { guard, reply, identify } from '@/lib/dashboard/auth'
import { isSection } from '@/lib/dashboard/definitions'
import { actionSchema, InputError } from '@/lib/dashboard/validation'
import { modify } from '@/lib/dashboard/mutations'

export async function POST(request: Request, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  if (!isSection(section)) return reply(404, 'Bagian tidak ditemukan.')
  const blocked = guard(request, ['karya', 'guru', 'fasilitas', 'galeri'].includes(section))
  if (blocked) return blocked
  try {
    const viewer = await identify(true)
    if (!viewer) return reply(401, 'Sesi berakhir. Masuk kembali untuk melanjutkan.')
    if (viewer.member.change_password) return reply(403, 'Ganti kata sandi sementara untuk melanjutkan.')
    if (section === 'pengguna' && viewer.member.role !== 'admin')
      return reply(403, 'Hanya admin yang dapat mengelola akun.')
    let payload: unknown
    let file: File | undefined
    if (request.headers.get('content-type')?.startsWith('multipart/form-data')) {
      const form = await request.formData().catch(() => null)
      const content = form?.get('data')
      const attachment = form?.get(section === 'karya' ? 'pdf' : 'image')
      if (typeof content !== 'string' || content.length > 250000 || !(attachment instanceof File))
        return reply(400, 'Formulir atau berkas tidak sesuai.')
      try {
        payload = JSON.parse(content)
      } catch {
        return reply(400, 'Periksa kembali formulir.')
      }
      file = attachment
    } else payload = await request.json().catch(() => null)
    const action = actionSchema.safeParse(payload)
    if (!action.success || (file && action.data.action !== 'save'))
      return reply(400, 'Periksa kembali isian formulir.')
    const result = await modify(viewer, section, action.data, file)
    if (!['pengguna', 'pesan'].includes(section)) {
      revalidateTag('wolasi-content', { expire: 0 })
      revalidatePath('/', 'layout')
    }
    return reply(
      200,
      action.data.action === 'delete' ? 'Data sudah dihapus.' : 'Perubahan tersimpan.',
      result,
    )
  } catch (error) {
    if (error instanceof InputError) return reply(error.status, error.message, { field: error.field })
    return reply(503, 'Penyimpanan belum berhasil. Periksa koneksi lalu coba lagi.')
  }
}

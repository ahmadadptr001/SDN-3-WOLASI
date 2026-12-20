import { questionSchema } from '@/lib/schema'
import { getSupabase } from '@/lib/supabase'

const reply = (status: number, message: string) => Response.json({ message }, { status })
const invalid = () =>
  reply(400, 'Periksa nama, alamat surel, topik, dan isi pesan. Hindari data pribadi anak.')

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site')
    return reply(403, 'Buka formulir di halaman Kontak.')
  if (Number(request.headers.get('content-length')) > 20000) return reply(413, 'Pesan terlalu panjang.')
  const type = request.headers.get('content-type')?.split(';')[0].toLowerCase()
  const native = type === 'application/x-www-form-urlencoded'
  if (!native && type !== 'application/json') return invalid()
  const fields = native ? await request.formData().catch(() => null) : null
  const payload = questionSchema.safeParse(
    fields
      ? { ...Object.fromEntries(fields), consent: fields.get('consent') === 'on' }
      : await request.json().catch(() => null),
  )
  if (!payload.success) return invalid()
  const db = getSupabase('server')
  const unavailable = () => reply(503, 'Pesan belum terkirim. Coba lagi atau kirim lewat surel.')
  if (!db) return unavailable()
  const { name, email, topic, message, consent } = payload.data
  try {
    const { data, error } = await db.rpc('wolasi_ask', {
      p_name: name,
      p_email: email,
      p_topic: topic,
      p_message: message,
      p_consent: consent,
    })
    if (error) return unavailable()
    if (data === false)
      return reply(
        429,
        'Terlalu banyak pesan. Coba lagi beberapa saat lagi atau hubungi sekolah lewat telepon.',
      )
    if (data !== true) return unavailable()
    if (native)
      return new Response(null, { status: 303, headers: { Location: '/kontak?status=diterima#pesan' } })
    return reply(201, 'Pesan Anda sudah masuk ke kotak pesan sekolah. Terima kasih.')
  } catch {
    return unavailable()
  }
}

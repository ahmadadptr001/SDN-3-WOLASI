import { getSite } from '@/lib/supabase'
import { socialCard } from '@/lib/social-card'
import { renderSocialImage } from '@/lib/social-image'

export const revalidate = 180

// Siapkan kartu utama saat build. Kartu lain dibuat ketika tautannya pertama dibagikan.
export function generateStaticParams() {
  return [{ path: ['beranda.jpg'] }]
}

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  const file = path.join('/')
  if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)?\.jpg$/.test(file)) return new Response(null, { status: 404 })
  const site = await getSite()
  const card = socialCard(site, file === 'beranda.jpg' ? '/' : '/' + file.slice(0, -4))
  if (!card) return new Response(null, { status: 404 })
  const bytes = await renderSocialImage(site, card)
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Content-Length': String(bytes.length),
      'Cache-Control': 'public, max-age=0, s-maxage=180, must-revalidate',
    },
  })
}

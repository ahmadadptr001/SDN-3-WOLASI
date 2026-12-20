import { getSite, getSupabase } from '@/lib/supabase'
import { publicImages } from '@/lib/pages'
import { assetPattern } from '@/lib/dashboard/validation'
import { bucket, storagePath } from '@/lib/dashboard/storage'
import { identify } from '@/lib/dashboard/auth'
import { privateHeaders } from '@/lib/dashboard/session'

export const dynamic = 'force-dynamic'
const missing = () => new Response(null, { status: 404, headers: privateHeaders })
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  if (!assetPattern.test(file)) return missing()
  const document = file.startsWith('dok-')
  const site = await getSite()
  const published = document ? site.works.some((w) => w.attachment === file) : publicImages(site).has(file)
  if (!published) {
    const viewer = await identify().catch(() => null)
    if (!viewer || viewer.member.change_password) return missing()
  }
  const db = getSupabase('server')
  if (!db) return missing()
  const { data, error } = await db.storage.from(bucket).download(storagePath(file))
  if (error || !data) return missing()
  return new Response(data, {
    headers: {
      ...privateHeaders,
      'Content-Type': document ? 'application/pdf' : 'image/webp',
      'Content-Length': String(data.size),
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': document ? 'attachment; filename="karya.pdf"' : 'inline',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  })
}

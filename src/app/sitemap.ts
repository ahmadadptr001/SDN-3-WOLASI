import type { MetadataRoute } from 'next'
import { getSite } from '@/lib/supabase'
import { staticPaths } from '@/lib/search'
import { siteOrigin } from '@/lib/origin'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ facilities, posts, works }, origin] = await Promise.all([getSite(), siteOrigin()])
  return [
    ...staticPaths.map((path) => ({ url: origin + path })),
    ...facilities.map((f) => ({ url: origin + '/fasilitas/' + f.slug })),
    ...works.map((w) => ({ url: origin + '/karya/' + w.slug })),
    ...posts.map((p) => ({ url: origin + '/berita/' + p.slug })),
  ]
}

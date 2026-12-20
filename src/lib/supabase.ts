import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { cache } from 'react'
import works from '@/data/karya.json'
import initial from '@/data/content.json'
import { siteSchema, type Site } from './schema'
import { pageContent, pageTitles, type PageKey } from './pages'

const snapshot = siteSchema.parse({ ...initial, works: works.works })

// Kunci layanan hanya untuk operasi server yang sudah diperiksa izinnya.
export function getSupabase(access: 'read' | 'server' = 'read') {
  return client(access, access === 'read')
}
function client(access: 'read' | 'server', cached: boolean) {
  const base = process.env.SUPABASE_BASE_URL?.trim()
  const key = (access === 'server' ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_API_KEY)?.trim()
  if (!base || !key) return null
  try {
    const url = new URL(base)
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    )
      return null
    if (!key.startsWith(access === 'server' ? 'sb_secret_' : 'sb_publishable_')) {
      const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString())
      if (payload.role !== (access === 'server' ? 'service_role' : 'anon')) return null
    }
    return createClient(url.origin, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch(input, init) {
          if (!cached) {
            return fetch(input, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15000) })
          }
          return fetch(input, {
            ...init,
            cache: 'force-cache',
            next: { revalidate: 180, tags: ['wolasi-content'] },
            signal: AbortSignal.timeout(7500),
          })
        },
      },
    })
  } catch {
    return null
  }
}

// Only the file changes. The library key remains stable for every content reference.
export async function editedFiles(db: NonNullable<ReturnType<typeof getSupabase>>) {
  const files = new Map<string, string>()
  const size = 500
  for (let start = 0; ; start += size) {
    const { data, error } = await db
      .from('wolasi_gallery')
      .select('image,edited_file')
      .not('edited_file', 'is', null)
      .order('image')
      .range(start, start + size - 1)
    // Allow read-only sites that have only installed the initial schema.
    if (error?.code === '42703') return files
    if (error) throw Error('Versi gambar tidak dapat dimuat.')
    for (const row of data) files.set(row.image, row.edited_file)
    if (data.length < size) return files
  }
}

// Resolve only images already referenced by public content. Never send the private file map.
function applyEdits(site: Site, files: Map<string, string>) {
  if (!files.size) return site
  const resolve = (id: string) => files.get(id) || id
  for (const group of [site.facilities, site.posts, site.team, site.works, site.gallery]) {
    for (const row of group) if (row.image) row.image = resolve(row.image)
  }
  const school = site.school
  if (school.logo) school.logo = resolve(school.logo)
  if (school.principal_image) school.principal_image = resolve(school.principal_image)
  for (const key of Object.keys(pageTitles) as PageKey[]) {
    const page = pageContent(site.pages, key)
    const overrides = { ...site.pages[key] }
    if ('image' in page) overrides.image = resolve(page.image)
    if ('banner' in page) overrides.banner = resolve(page.banner)
    if ('slides' in page) overrides.slides = page.slides.map(resolve)
    site.pages[key] = overrides
  }
  return site
}

type Content = Site & { connected: boolean }
export const getSite = cache(async (): Promise<Content> => {
  const supabase = getSupabase()
  if (supabase) {
    try {
      const media = client('server', true)
      const [{ data, error }, files] = await Promise.all([
        supabase.rpc('wolasi_site', {}, { get: true }),
        media ? editedFiles(media) : new Map<string, string>(),
      ])
      if (error) throw new Error(error.code)
      const result = siteSchema.safeParse(data)
      if (result.success) return { ...applyEdits(result.data, files), connected: true }
      console.warn(
        'Struktur data SD Negeri 3 Wolasi tidak sesuai.',
        result.error.issues.map((i) => i.path.join('.')),
      )
    } catch {
      console.warn('Data Supabase tidak tersedia. Menampilkan salinan konten sekolah.')
    }
  }
  return { ...snapshot, connected: false }
})

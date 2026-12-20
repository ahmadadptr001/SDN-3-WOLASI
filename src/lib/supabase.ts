import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { cache } from 'react'
import works from '@/data/karya.json'
import initial from '@/data/content.json'
import { siteSchema, type Site } from './schema'

const snapshot = siteSchema.parse({ ...initial, works: works.works })

// Kunci layanan hanya untuk operasi server yang sudah diperiksa izinnya.
export function getSupabase(access: 'read' | 'server' = 'read') {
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
          if (access === 'server') {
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

type Content = Site & { connected: boolean }
export const getSite = cache(async (): Promise<Content> => {
  const supabase = getSupabase()
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('wolasi_site', {}, { get: true })
      if (error) throw new Error(error.code)
      const result = siteSchema.safeParse(data)
      if (result.success) return { ...result.data, connected: true }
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

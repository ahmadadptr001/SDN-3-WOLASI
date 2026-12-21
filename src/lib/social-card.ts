import { pageContent, type PageKey } from './pages'
import { dateText } from './format'
import type { Site } from './schema'

// Satu daftar untuk sitemap, metadata halaman, dan gambar yang dapat dibuka tanpa akun.
const publicPages = {
  '/': ['beranda', 'Beranda'],
  '/profil': ['profil', 'Profil Sekolah'],
  '/profil/sejarah': ['sejarah', 'Sejarah Sekolah'],
  '/profil/akreditasi': ['akreditasi', 'Akreditasi Sekolah'],
  '/fasilitas': ['fasilitas', 'Fasilitas Sekolah'],
  '/guru': ['guru', 'Guru & Tenaga Kependidikan'],
  '/galeri': ['galeri', 'Galeri Sekolah'],
  '/karya': ['karya', 'Ruang Karya'],
  '/berita': ['berita', 'Berita & Pengumuman'],
  '/kontak': ['kontak', 'Kontak & Lokasi'],
  '/petunjuk-arah': ['kontak', 'Petunjuk Arah'],
  '/ppdb': ['ppdb', 'PPDB dan SPMB Kelas I'],
  '/ppdb/daftar': ['ppdb', 'Daftar online kelas I'],
  '/kebijakan-privasi': ['kebijakan-privasi', 'Kebijakan Privasi'],
  '/syarat-ketentuan': ['syarat-ketentuan', 'Syarat dan Ketentuan'],
} as const satisfies Record<string, readonly [PageKey, string]>

export const staticPaths = Object.keys(publicPages)
export type PublicPath = keyof typeof publicPages | `/${'berita' | 'karya' | 'fasilitas'}/${string}`
export const cardSize = { width: 1200, height: 630 }

export type SocialCard = {
  home?: true
  title: string
  description: string
  image: string
  label?: string
  caption?: string
  article?: { section: string; publishedTime?: string }
}

export function socialCard(site: Site, path: string): SocialCard | null {
  const { school: s, pages } = site
  if (Object.hasOwn(publicPages, path)) {
    const [key, title] = publicPages[path as keyof typeof publicPages]
    const content = pageContent(pages, key)
    const card: SocialCard = {
      title,
      description: 'lead' in content ? content.lead : s.intro,
      image: 'image' in content ? content.image : pageContent(pages, 'profil').image,
    }
    switch (path) {
      case '/':
        card.home = true
        card.title = s.name
        card.image = pageContent(pages, 'beranda').slides[0] || card.image
        break
      case '/petunjuk-arah':
        card.description = `Peta dan rute menuju ${s.name} di ${s.address}, ${s.region}.`
        break
      case '/profil/akreditasi':
        card.caption = `Peringkat ${s.accreditation} · ${s.accreditation_year}`
        card.description = `Akreditasi ${s.name} peringkat ${s.accreditation} tahun ${s.accreditation_year}. Lihat riwayat dan nomor keputusan.`
        break
      case '/ppdb/daftar':
        card.description = `Daftar online kelas I di ${s.name}. Siapkan berkas dan pilih jalur saat pendaftaran dibuka.`
        break
    }
    return card
  }

  const match = /^\/(berita|karya|fasilitas)\/([a-z0-9-]+)$/.exec(path)
  if (!match) return null
  const [, group, slug] = match
  if (group === 'fasilitas') {
    const item = site.facilities.find((f) => f.slug === slug)
    if (!item) return null
    return {
      title: item.title,
      description: item.intro,
      image: item.image,
      label: 'Fasilitas sekolah',
      caption: item.metric,
    }
  }
  const item = (group === 'karya' ? site.works : site.posts).find((p) => p.slug === slug)
  if (!item) return null
  const example = 'is_example' in item && item.is_example
  return {
    title: item.title,
    description: (example ? 'Contoh karya. ' : '') + item.excerpt,
    image: item.image,
    label: group === 'berita' ? item.category : example ? 'Contoh karya' : 'Ruang Karya',
    caption: group === 'karya' ? item.category : item.date ? dateText(item.date) : undefined,
    article: { section: item.category, publishedTime: item.date || undefined },
  }
}

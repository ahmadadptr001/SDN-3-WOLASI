import defaults from '@/data/pages.json'
import type { Site } from './schema'

export const heroInterval = { min: 2, max: 30 } as const
export type PageKey = keyof typeof defaults
type PageData = Omit<typeof defaults, 'kontak'> & {
  kontak: Omit<typeof defaults.kontak, 'social'> & { social: [string, string][] }
}
export const pageTitles: Record<PageKey, string> = {
  beranda: 'Beranda',
  profil: 'Profil sekolah',
  sejarah: 'Sejarah sekolah',
  akreditasi: 'Akreditasi',
  fasilitas: 'Fasilitas',
  guru: 'Guru dan staf',
  galeri: 'Galeri',
  karya: 'Ruang Karya',
  berita: 'Berita',
  kontak: 'Kontak dan lokasi',
  ppdb: 'Panduan PPDB',
  'kebijakan-privasi': 'Kebijakan privasi',
  'syarat-ketentuan': 'Syarat dan ketentuan',
  sumber: 'Sumber rujukan',
}
export function pageContent<Key extends PageKey>(pages: Site['pages'], key: Key): PageData[Key] {
  const fallback = defaults[key]
  const current = pages[key] ?? {}
  const content: Record<string, unknown> = { ...fallback }
  for (const [field, original] of Object.entries(fallback)) {
    const value = current[field]
    if (typeof original === 'string' && typeof value === 'string' && value.trim()) {
      if (key === 'sumber' && !/^https:\/\//i.test(value)) continue
      if (['image', 'banner'].includes(field) && !/^[a-z0-9-]+$/.test(value)) continue
      content[field] = value
    } else if (
      field === 'interval' &&
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= heroInterval.min &&
      value <= heroInterval.max
    ) {
      content[field] = value
    } else if (Array.isArray(original) && Array.isArray(value) && value.length) {
      if (field === 'social') {
        if (
          value.length <= 8 &&
          value.every(
            (link) =>
              Array.isArray(link) &&
              link.length === 2 &&
              typeof link[0] === 'string' &&
              link[0].trim() &&
              typeof link[1] === 'string' &&
              /^https:\/\/[^/\s@]+(?:\/|$)/i.test(link[1]),
          )
        )
          content[field] = value
        continue
      }
      if (field === 'slides' && (value.length > 6 || new Set(value).size !== value.length)) continue
      const template = original[0]
      if (
        Array.isArray(template)
          ? value.every(
              (row) =>
                Array.isArray(row) &&
                row.length === template.length &&
                row.every((cell) => typeof cell === 'string'),
            )
          : value.every((v) => typeof v === 'string' && (field !== 'slides' || /^[a-z0-9-]+$/.test(v)))
      )
        content[field] = value
    }
  }
  return content as PageData[Key]
}
export function publicImages(site: Site) {
  const images = new Set<string>()
  for (const group of [site.gallery, site.posts, site.facilities, site.team, site.works]) {
    for (const item of group) if (item.image) images.add(item.image)
  }
  if (site.school.logo) images.add(site.school.logo)
  if (site.school.show_welcome && site.school.principal_image) images.add(site.school.principal_image)
  for (const key of Object.keys(defaults) as PageKey[]) {
    for (const file of pageImages(pageContent(site.pages, key))) images.add(file)
  }
  return images
}
export function pageImages(content: Record<string, unknown>) {
  const files = [content.image, content.banner, ...(Array.isArray(content.slides) ? content.slides : [])]
  return files.filter((v): v is string => typeof v === 'string' && Boolean(v))
}

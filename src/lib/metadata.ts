import 'server-only'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createHash } from 'node:crypto'
import { library } from '@/data/content.json'
import { getSite } from './supabase'
import { siteOrigin } from './origin'
import { cardSize, socialCard, type PublicPath } from './social-card'

function concise(text: string) {
  const value = text.replace(/\s+/g, ' ').trim()
  if (value.length <= 220) return value
  return (
    Array.from(value)
      .slice(0, 219)
      .join('')
      .replace(/\s+\S*$/, '') + '…'
  )
}

export async function publicMetadata(path: PublicPath): Promise<Metadata> {
  const site = await getSite()
  const card = socialCard(site, path)
  if (!card) notFound()

  const { school } = site
  const origin = await siteOrigin()
  const url = new URL(path, origin).href
  const title =
    path === '/'
      ? school.name + ' | ' + school.tagline
      : card.title.includes(school.name)
        ? card.title
        : card.title + ' | ' + school.name
  const description = concise(card.description)
  const photo =
    site.gallery.find((p) => p.image === card.image) ?? library.find((p) => p.image === card.image)
  const alt = photo
    ? concise(card.title + ' — ' + (photo.is_illustration ? 'Ilustrasi. ' : '') + photo.alt)
    : title
  // Versi baru saat judul, logo, atau foto yang diterbitkan berubah.
  const revision = createHash('sha256')
    .update(JSON.stringify([school.name, school.tagline, school.logo, card]))
    .digest('hex')
    .slice(0, 12)
  const image = new URL('/og' + (path === '/' ? '/beranda' : path) + '.jpg?v=' + revision, origin).href
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      ...(card.article ? { type: 'article' as const, ...card.article } : { type: 'website' as const }),
      title,
      description,
      url,
      locale: 'id_ID',
      siteName: school.name,
      images: [{ url: image, ...cardSize, type: 'image/jpeg', alt }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [{ url: image, alt }] },
  }
}

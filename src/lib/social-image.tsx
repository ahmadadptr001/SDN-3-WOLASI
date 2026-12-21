import 'server-only'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { ImageResponse } from 'next/og'
import { getSupabase } from './supabase'
import { publicImages } from './pages'
import { assetPattern } from './dashboard/validation'
import { bucket, storagePath } from './dashboard/storage'
import { cardSize, type SocialCard } from './social-card'
import type { Site } from './schema'

const { width, height } = cardSize
// Fokus horizontal foto bawaan. Unggahan sekolah memakai bagian tengah gambar.
const focalPoint: Record<string, number> = {
  upacara: 0.47,
  sekolah: 0.58,
  bergabung: 0.69,
  'karya-puisi': 0.34,
  'karya-kolase': 0.36,
  'galeri-sampul': 0.65,
}
const ink = '#16233b'
const red = '#cb1029'

async function readAsset(id: string, published: Set<string>) {
  if (!/^[a-z0-9-]+$/.test(id)) throw Error('Nama gambar tidak valid.')
  if (!id.startsWith('unggah-')) return readFile(join(process.cwd(), 'public', 'images', id + '.webp'))
  if (!assetPattern.test(id) || !published.has(id)) throw Error('Gambar belum terbit.')
  const db = getSupabase('server')
  if (!db) throw Error('Media belum tersedia.')
  const { data, error } = await db.storage.from(bucket).download(storagePath(id))
  if (error || !data) throw Error('Gambar tidak dapat dimuat.')
  return Buffer.from(await data.arrayBuffer())
}

async function prepare(id: string, published: Set<string>, logo = false): Promise<Buffer> {
  try {
    const image = sharp(await readAsset(id, published), { limitInputPixels: 35_000_000 })
    if (logo)
      return await image.resize(156, 156, { fit: 'contain', background: '#ffffff00' }).png().toBuffer()
    const { width: w, height: h } = await image.metadata()
    const photoWidth = id === 'upacara' ? width : 675
    const focus = focalPoint[id] ?? 0.5
    const cropWidth = Math.min(w, Math.round((h * photoWidth) / height))
    const left = Math.max(0, Math.min(w - cropWidth, Math.round(w * focus - cropWidth / 2)))
    return await image
      .extract({ left, top: 0, width: cropWidth, height: h })
      .resize(photoWidth, height)
      .extend({ left: width - photoWidth, background: '#fffdfb' })
      .flatten({ background: '#fffdfb' })
      .raw()
      .toBuffer()
  } catch (error) {
    const fallback = logo ? 'tut-wuri' : 'sekolah'
    if (id === fallback) throw error
    return prepare(fallback, published, logo)
  }
}

async function inter(weight: 600 | 800) {
  const file = join(
    process.cwd(),
    'node_modules',
    '@fontsource',
    'inter',
    'files',
    `inter-latin-${weight}-normal.woff`,
  )
  return { name: 'Inter', weight, data: await readFile(file) }
}

// Hanya gunakan karakter yang tersedia di font lokal untuk menghindari permintaan font atau emoji eksternal.
const clean = (s: string) =>
  s
    .replace(/[^\p{Script=Latin}\p{N}\p{P}\p{Z}+&]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export async function renderSocialImage(site: Site, card: SocialCard) {
  const { school } = site
  const published = publicImages(site)
  const [photo, logo, regular, bold] = await Promise.all([
    prepare(card.image, published),
    prepare(school.logo || 'tut-wuri', published, true),
    inter(600),
    inter(800),
  ])
  const home = !!card.home
  const title = clean(card.title) || clean(school.name)
  const longest = Math.max(...title.split(' ').map((word) => word.length))
  const fontSize =
    longest > 15 ? 45 : title.length <= 18 ? 83 : title.length <= 30 ? 66 : title.length <= 54 ? 55 : 46
  const caption = clean(card.caption || school.tagline)
  const split = / kelas i$/i.test(title) ? title.length - ' kelas I'.length : title.lastIndexOf(' ')
  const accent = home ? title.length <= 20 && split <= 12 : !card.label
  const layer = new ImageResponse(
    <div
      style={{
        height,
        width,
        display: 'flex',
        fontFamily: 'Inter',
        fontWeight: 600,
        color: ink,
        position: 'relative',
      }}
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 1200 630"
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        {card.image === 'upacara' ? (
          <g>
            <defs>
              <linearGradient id="paper" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fffdfb" />
                <stop offset="55%" stopColor="#fffdfb" />
                <stop offset="78%" stopColor="#fffdfb" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#fffdfb" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="654" height="630" fill="url(#paper)" />
            <path d="M0 600 Q410 580 659 630 H0Z" fill="#fffdfb" />
          </g>
        ) : (
          <g>
            <path d="M0 0 H586 C765 182 753 432 548 630 H0Z" fill="#ffe4e7" />
            <path d="M0 0 H566 C742 181 743 438 517 630 H0Z" fill="#fffdfb" />
          </g>
        )}
        <path d="M0 549 C141 589 316 648 517 630 H0Z" fill="#ffe5e8" />
        <path d="M0 591 C170 592 263 642 445 630 H0Z" fill={red} />
        <path d="M980 630 Q1135 596 1200 506 V630Z" fill="#ffffff" />
        <path d="M1028 630 Q1143 606 1200 544 V630Z" fill={red} />
      </svg>
      <div style={{ display: 'flex', position: 'absolute', top: 56, left: 68, alignItems: 'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse menerima logo dalam memori. */}
        <img
          src={'data:image/png;base64,' + logo.toString('base64')}
          alt=""
          width={home ? 88 : 68}
          height={home ? 88 : 68}
        />
        {!home && (
          <div
            style={{
              marginLeft: 17,
              fontSize: 29,
              letterSpacing: -1,
              fontWeight: 800,
              width: 435,
              display: 'block',
              lineClamp: 2,
              wordBreak: 'break-word',
            }}
          >
            {clean(school.name)}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          position: 'absolute',
          left: 68,
          top: 145,
          height: 365,
          width: 574,
          justifyContent: 'center',
        }}
      >
        {card.label && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontSize: 23,
              fontWeight: 800,
              color: red,
              marginBottom: 19,
              letterSpacing: 0.4,
            }}
          >
            <span style={{ width: 40, height: 5, backgroundColor: red, marginRight: 13 }} />
            <span style={{ width: 490, display: 'block', lineClamp: 1, wordBreak: 'break-word' }}>
              {clean(card.label)}
            </span>
          </div>
        )}
        {accent && split > 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              fontWeight: 800,
              letterSpacing: '-0.052em',
              lineHeight: 1.06,
              fontSize: home ? 93 : fontSize,
            }}
          >
            <div>{title.slice(0, split)}</div>
            <div style={{ color: red, fontSize: home ? 109 : fontSize }}>{title.slice(split + 1)}</div>
          </div>
        ) : (
          <div
            style={{
              fontSize,
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '-0.044em',
              display: 'block',
              lineClamp: 4,
              textWrap: title.length > 30 && title.length < 75 ? 'balance' : 'wrap',
              wordBreak: 'break-word',
            }}
          >
            {title}
          </div>
        )}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 70,
          top: 508,
          width: 494,
          fontSize: caption.length > 38 ? 22 : 26,
          color: '#425068',
          lineHeight: 1.2,
          letterSpacing: -0.6,
          display: 'block',
          lineClamp: 2,
          wordBreak: 'break-word',
        }}
      >
        {caption}
      </div>
    </div>,
    { ...cardSize, fonts: [regular, bold] },
  )
  const overlay = Buffer.from(await layer.arrayBuffer())
  return sharp(photo, { raw: { width, height, channels: 3 } })
    .composite([{ input: overlay }])
    .jpeg({ quality: 89, mozjpeg: true })
    .toBuffer()
}

import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import sharp from 'sharp'
import initial from '../src/data/content.json'
import samples from '../src/data/karya.json'
import { siteSchema } from '../src/lib/schema'
import { socialCard } from '../src/lib/social-card'

// Baca hanya <head> yang diterima perayap sebelum JavaScript situs berjalan.
async function getPreview(request: APIRequestContext, page: Page, path: string, agent = 'WhatsApp/2.24') {
  const response = await request.get(path, { headers: { 'User-Agent': agent } })
  expect(response.status(), path).toBe(200)
  const head = (await response.text()).split('</head>')[0]
  return page.evaluate((html) => {
    const doc = new DOMParser().parseFromString(html + '</head>', 'text/html')
    const tags: Record<string, string> = {}
    for (const el of doc.head.querySelectorAll('meta[property], meta[name]')) {
      const key = el.getAttribute('property') || el.getAttribute('name')!
      if (key.startsWith('og:') || key.startsWith('twitter:') || key.startsWith('article:')) {
        if (key in tags) throw Error('Metadata ganda ' + key)
        tags[key] = el.getAttribute('content') ?? ''
      }
    }
    return {
      tags,
      title: doc.title,
      description: doc.querySelector('meta[name="description"]')?.getAttribute('content'),
      canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),
      robots: doc.querySelector('meta[name="robots"]')?.getAttribute('content'),
    }
  }, head)
}

test('setiap URL sitemap memiliki kartu Open Graph dan X yang bisa diunduh tanpa sesi', async ({
  request,
  page,
}) => {
  test.setTimeout(120000)
  const sitemap = await (await request.get('/sitemap.xml')).text()
  const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => new URL(m[1]))
  expect(urls.length).toBeGreaterThan(14)
  const images = new Set<string>()
  for (const url of urls) {
    const { pathname } = url
    const { tags, title, description, canonical } = await getPreview(request, page, pathname)
    expect(canonical, pathname).toBe(url.href)
    expect(tags['og:url']).toBe(canonical)
    expect(tags['og:title']).toBe(title)
    expect(tags['og:description']).toBe(description)
    expect(tags['og:description'].length).toBeGreaterThan(0)
    expect(tags['og:site_name']).toBeTruthy()
    expect(tags['og:locale']).toBe('id_ID')
    const article = /^\/(karya|berita)\//.test(pathname)
    expect(tags['og:type']).toBe(article ? 'article' : 'website')
    if (article) expect(tags['article:section']).toBeTruthy()
    if (pathname.startsWith('/berita/')) expect(tags['article:published_time']).toMatch(/^\d{4}-\d{2}-\d{2}/)
    expect(tags['twitter:card']).toBe('summary_large_image')
    expect(tags['twitter:title']).toBe(title)
    expect(tags['twitter:description']).toBe(description)
    expect(tags['twitter:image']).toBe(tags['og:image'])
    expect(tags['twitter:image:alt']).toBe(tags['og:image:alt'])
    expect(tags['og:image:alt']).toBeTruthy()
    expect(tags['og:image:type']).toBe('image/jpeg')
    expect(tags['og:image:width']).toBe('1200')
    expect(tags['og:image:height']).toBe('630')
    const image = new URL(tags['og:image'])
    expect(image.origin).toBe(url.origin)
    expect(image.pathname).toBe('/og' + (pathname === '/' ? '/beranda' : pathname) + '.jpg')
    expect(image.search).toMatch(/^\?v=[a-f0-9]{12}$/)
    const res = await request.get(image.pathname + image.search)
    expect(res.status(), pathname).toBe(200)
    expect(res.headers()['content-type']).toBe('image/jpeg')
    const buffer = await res.body()
    expect(buffer.byteLength).toBeLessThan(512 * 1024)
    expect(await sharp(buffer).metadata()).toMatchObject({ width: 1200, height: 630, format: 'jpeg' })
    images.add(image.href)
  }
  expect(images.size).toBe(urls.length)
})

test('perayap menerima URL bersih dan identitas halaman yang sama di HTML awal', async ({
  request,
  page,
}) => {
  for (const agent of [
    'facebookexternalhit/1.1',
    'Twitterbot/1.0',
    'TelegramBot',
    'LinkedInBot/1.0',
    'Discordbot/2.0',
  ]) {
    const { tags, canonical } = await getPreview(
      request,
      page,
      '/kontak?topik=ppdb&ref=contoh-rahasia',
      agent,
    )
    expect(tags['og:title'], agent).toContain('Kontak & Lokasi')
    expect(tags['og:url']).toBe(canonical)
    expect(canonical).toMatch(/\/kontak$/)
    expect(JSON.stringify(tags)).not.toContain('contoh-rahasia')
    const image = new URL(tags['og:image'])
    const head = await request.head(image.pathname + image.search)
    expect(head.status()).toBe(200)
    expect(head.headers()['content-type']).toBe('image/jpeg')
  }
})

test('perayap mendapat 404 tanpa kartu untuk tautan detail yang tidak ditemukan', async ({ request }) => {
  for (const group of ['berita', 'karya', 'fasilitas']) {
    const res = await request.get('/' + group + '/tidak-dikenal', {
      headers: { 'User-Agent': 'WhatsApp/2.24' },
    })
    expect(res.status(), group).toBe(404)
    const html = await res.text()
    expect(html).toContain('noindex')
    expect(html).not.toMatch(/(?:property="og:|name="twitter:)/)
  }
})

test('pencarian dan halaman privat tidak menjadi sumber gambar atau metadata sosial', async ({
  request,
  page,
}) => {
  for (const path of ['/login', '/cari', '/ppdb/status', '/ppdb/pulihkan']) {
    const { tags, robots, canonical } = await getPreview(request, page, path + '?q=pribadi')
    expect(robots, path).toContain('noindex')
    expect(tags, path).toEqual({})
    expect(canonical).toBeUndefined()
  }
  for (const route of [
    'login',
    'dashboard',
    'cari',
    'ppdb/status',
    'ppdb/pulihkan',
    'berita/tidak-dikenal',
    'media/unggah-contoh',
  ]) {
    const res = await request.get('/og/' + route + '.jpg')
    expect(res.status(), route).toBe(404)
  }
})

test('kartu mengikuti foto terbit, urutan carousel, dan penarikan konten', () => {
  const site = siteSchema.parse({ ...initial, works: samples.works })
  site.pages.beranda = { slides: ['belajar', 'sekolah'] }
  expect(socialCard(site, '/')?.image).toBe('belajar')
  site.pages.guru = { image: 'kelas' }
  expect(socialCard(site, '/guru')?.image).toBe('kelas')
  const [post] = site.posts
  const path = '/berita/' + post.slug
  expect(socialCard(site, path)).toMatchObject({
    title: post.title,
    description: post.excerpt,
    image: post.image,
  })
  site.posts = []
  expect(socialCard(site, path)).toBeNull()
  expect(socialCard(site, '/karya/pagi-di-aoma')?.description).toContain('Contoh karya')
})

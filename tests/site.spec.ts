import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import galleryWorks from '../src/data/karya.json'
import content from '../src/data/content.json'
import { welcomeContent } from '../src/lib/welcome'
import { staticPaths } from '../src/lib/search'

// Exercise Leaflet without repeatedly fetching public map tiles in automated tests.
const tilePattern = 'https://tile.openstreetmap.org/**'
test.beforeEach(async ({ page }) => {
  await page.route(tilePattern, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#eaf2ef"/></svg>',
    }),
  )
})

const paths = [
  ...staticPaths,
  '/cari',
  '/login',
  '/ppdb/status',
  '/ppdb/pulihkan',
  ...galleryWorks.works.map((w) => '/karya/' + w.slug),
  ...content.facilities.map((f) => '/fasilitas/' + f.slug),
  ...content.posts.map((p) => '/berita/' + p.slug),
]

test('peta situs, halaman detail dan alamat yang tidak dikenal', async ({ request }) => {
  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.status()).toBe(200)
  const xml = await sitemap.text()
  for (const path of paths.filter(
    (p) => p !== '/cari' && p !== '/login' && p !== '/ppdb/status' && p !== '/ppdb/pulihkan',
  ))
    expect(xml).toContain(path + '</loc>')
  expect(await (await request.get('/robots.txt')).text()).toContain('/sitemap.xml')
  for (const path of [
    '/karya/tidak-dikenal',
    '/berita/tidak-dikenal',
    '/fasilitas/tidak-dikenal',
    '/tidak-ada',
  ]) {
    const res = await request.get(path)
    expect(res.status(), path).toBe(404)
    expect(await res.text()).toContain('Halaman tidak ditemukan')
  }
})

for (const width of [320, 360, 768, 1280, 1440]) {
  test('halaman, media, tautan dan tata letak ' + width, async ({ page }) => {
    test.setTimeout(150000)
    await page.setViewportSize({ width, height: 900 })
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message.slice(0, 100)))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 100))
    })
    const badLinks = new Set<string>()
    for (const path of paths) {
      const res = await page.goto(path)
      expect(res?.status(), path).toBe(200)
      await expect(page.locator('h1')).toHaveCount(1)
      if (path === '/petunjuk-arah' || path === '/ppdb/daftar') {
        await expect(page.locator('.site-header, #mobile-menu')).toHaveCount(0)
      }
      await page.evaluate(async () => {
        await document.fonts.ready
        window.scrollTo(0, document.body.scrollHeight)
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        )
        window.scrollTo(0, 0)
      })
      const data = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        clipped: [...document.querySelectorAll('.page-intro, .head-berita .page-art, .latest-headline')]
          .filter((el) => {
            const box = el.getBoundingClientRect()
            const banner = el.closest('.page-banner')!.getBoundingClientRect()
            return (
              box.left < banner.left - 1 ||
              box.right > banner.right + 1 ||
              el.scrollWidth > el.clientWidth + 1
            )
          })
          .map((el) => el.className),
        links: Array.from(document.links)
          .filter((a) => a.origin === location.origin && !a.getAttribute('href')?.startsWith('#'))
          .map((a) => a.pathname),
        broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.alt),
        missing: [...document.querySelectorAll('a,button')]
          .filter(
            (i) => !i.getAttribute('aria-label') && !i.textContent?.trim() && !i.querySelector('img[alt]'),
          )
          .map((i) => i.className),
      }))
      expect(data.overflow, path).toBeLessThanOrEqual(1)
      expect(data.clipped, path).toEqual([])
      expect(data.broken, path).toEqual([])
      expect(data.missing, path).toEqual([])
      data.links.filter((l) => !paths.includes(l)).forEach((l) => badLinks.add(l))
    }
    expect([...badLinks]).toEqual([])
    expect(errors).toEqual([])
  })
}

test('sorotan, lencana, pintasan fasilitas dan navigasi profil', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.hero-picture.current img')).toBeVisible()
  await expect(page.locator('.hero button')).toHaveCount(0)
  await expect(page.locator('h1')).toContainText('SD Negeri 3 Wolasi')
  await expect(page.locator('video')).toHaveCount(0)
  await expect(page.getByText(/video profil/i)).toHaveCount(0)
  expect(await page.locator('.welcome').evaluate((e) => getComputedStyle(e, '::before').content)).toBe('none')
  const seal = page.getByRole('link', { name: /Akreditasi B/ })
  await expect(seal).toBeVisible()
  await expect(seal.locator('textPath')).toHaveText('AKREDITASI')
  await seal.click()
  await expect(page).toHaveURL(/profil\/akreditasi$/)
  await expect(page.locator('.page-banner .seal-grade')).toHaveText('B')
  await page.goto('/')
  const panels = page.locator('.ag-panel')
  await expect(panels).toHaveCount(content.facilities.length)
  await panels.nth(1).hover()
  await expect(panels.nth(1)).toHaveAttribute('aria-current', 'true')
  await panels.nth(1).focus()
  await page.keyboard.press('ArrowLeft')
  await expect(panels.first()).toBeFocused()
  await expect(panels.first()).toHaveAttribute('aria-current', 'true')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/fasilitas\/perpustakaan$/)
  await page.getByRole('button', { name: 'Profil', exact: true }).click()
  await page.locator('#profile-links').getByText('Sejarah Sekolah').click()
  await expect(page.getByRole('heading', { name: 'Sejarah Sekolah' })).toBeVisible()
})

test('menu ponsel, filter, galeri keyboard dan pencarian', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Buka menu' }).click()
  await page.locator('#menu').getByText('Galeri').click()
  await page.getByRole('button', { name: 'Fasilitas', exact: true }).click()
  await expect(page.locator('.gallery-card')).toHaveCount(3)
  await page.locator('.gallery-card').first().click()
  await expect(page.getByRole('dialog')).toContainText('1 dari 3')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('dialog')).toContainText('2 dari 3')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Buka menu' }).click()
  await page.getByRole('link', { name: 'Cari di situs' }).click()
  await page.getByLabel('Kata kunci').fill('Perpustakaan')
  await page.getByRole('button', { name: 'Cari', exact: true }).click()
  await page
    .locator('.search-page')
    .getByRole('link', { name: /Perpustakaan/ })
    .first()
    .click()
  await expect(page).toHaveURL(/fasilitas\/perpustakaan$/)
  await page.goto('/cari?q=nomatchzzz')
  await expect(page.getByText('Kembali ke tautan cepat')).toBeVisible()
})

test('sampul publik memakai foto berbeda dan tautan langsung yang sesuai isi halaman', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/galeri')
  const album = page.locator('.album-prints img')
  await expect(album.first()).toBeVisible()
  const sources = await album.evaluateAll((imgs) => imgs.map((img) => img.getAttribute('src')))
  expect(sources.length).toBeGreaterThan(1)
  expect(new Set(sources).size).toBe(sources.length)
  await page.goto('/guru')
  const shortcut = page.locator('.page-intro .more')
  const section = (await page.locator('#direktori').count()) ? '#direktori' : '#peran'
  await expect(shortcut).toHaveAttribute('href', section)
  await shortcut.click()
  await expect(page.locator(section + ' h2')).toBeInViewport()
  await page.goto('/kontak')
  await page.getByRole('link', { name: 'Kirim pertanyaan', exact: true }).click()
  await expect(page.locator('#pesan h2')).toBeInViewport()
  await page.goto('/kontak?status=diterima')
  await expect(page.locator('.contact-shortcuts a[href="#pesan"]')).toHaveCount(0)
  await page.goto('/berita')
  const latest = page.locator('.latest-headline')
  const href = await page.locator('.cards .card').first().getAttribute('href')
  await expect(latest).toHaveAttribute('href', href!)
  await latest.click()
  await expect(page).toHaveURL(href!)
})

test('berita, filter, detail dan navigasi kembali', async ({ page }) => {
  await page.goto('/berita')
  await page.getByRole('button', { name: 'Arsip' }).click()
  await expect(page.locator('.card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Semua', exact: true }).click()
  await page.getByLabel('Cari berita').fill('literasi')
  await expect(page.locator('.card')).toHaveCount(1)
  await page.locator('.card').click()
  await expect(page.locator('.article-sources')).toBeVisible()
  await page.locator('.article-page header a').click()
  await expect(page).toHaveURL(/\/berita$/)
})

test('PPDB dan formulir tanpa menulis ke basis data', async ({ page, request }) => {
  await page.goto('/ppdb')
  await page.getByRole('checkbox').first().check()
  await expect(page.getByText('1 dari 4 selesai')).toBeVisible()
  await page.getByRole('button', { name: 'Atur ulang', exact: true }).click()
  await expect(page.getByText('0 dari 4 selesai')).toBeVisible()
  await page.locator('summary').first().click()
  await expect(page.locator('details[open]')).toHaveCount(1)
  await page.getByText('Tanya Sekolah', { exact: true }).click()
  await expect(page.getByLabel('Topik')).toHaveValue('Penerimaan murid baru')
  const bad = await request.post('/api/kontak', { data: { name: 'x' } })
  expect(bad.status()).toBe(400)
  const form = page.locator('form')
  await expect(form).toHaveAttribute('method', 'post')
  await page.getByLabel('Nama lengkap').fill('Penguji Situs')
  await page.getByLabel('Alamat surel').fill('penguji@example.invalid')
  await page.getByLabel('Pesan', { exact: true }).fill('Bagaimana persiapan pendaftaran untuk kelas satu?')
  await page.getByRole('checkbox').check()
  const send = page.getByRole('button', { name: 'Kirim Pesan', exact: true })
  if (await send.count()) {
    await page.route('**/api/kontak', (route) =>
      route.fulfill({ status: 503, json: { message: 'Pesan belum terkirim' } }),
    )
    await send.click()
    await expect(page.getByRole('alert').filter({ hasText: 'Pesan belum terkirim' })).toBeVisible()
    await page.route('**/api/kontak', (route) => route.fulfill({ status: 201, json: { message: 'OK' } }))
    await send.click()
    await expect(page.getByText('Pesan telah diterima')).toBeVisible()
    expect(page.url()).not.toContain('penguji')
  } else {
    await expect(page.getByText('Buat Draf Surel')).toBeVisible()
  }
})

test('aksesibilitas halaman utama', async ({ page }) => {
  test.setTimeout(125000)
  for (const path of [
    '/',
    '/profil',
    '/profil/sejarah',
    '/profil/akreditasi',
    '/guru',
    '/galeri',
    '/karya',
    '/karya/pagi-di-aoma',
    '/login',
    '/berita',
    '/kontak',
    '/petunjuk-arah',
    '/fasilitas',
    '/ppdb',
    '/ppdb/daftar',
    '/ppdb/status',
    '/ppdb/pulihkan',
    '/cari',
  ]) {
    await page.goto(path)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect
      .soft(
        results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        path,
      )
      .toEqual([])
  }
})

test('konfeti mouse, animasi lencana, dan pengurangan gerak', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const layer = page.locator('.celebration-cursor')
  await expect(layer).toHaveCount(1)
  await expect(layer).toHaveCSS('pointer-events', 'none')
  const seal = page.locator('.seal-magnet')
  const spot = await seal.boundingBox()
  if (!spot) throw Error('Tidak ada lencana')
  const hasInk = () =>
    layer.evaluate((element) => {
      const canvas = element as HTMLCanvasElement
      const ctx = canvas.getContext('2d')!
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((p) => p > 0)
    })
  await page.mouse.move(180, 285)
  await page.mouse.move(spot.x + spot.width / 3, spot.y + spot.height / 2, { steps: 8 })
  await expect.poll(hasInk).toBe(true)
  await expect(seal).toHaveAttribute('data-magnet-active', '')
  await expect.poll(hasInk).toBe(false)
  await page.mouse.down()
  await expect.poll(hasInk).toBe(true)
  await page.mouse.up()
  await expect(page).toHaveURL(/profil\/akreditasi$/)
  await expect(layer).toHaveCount(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(layer).toHaveCount(0)
  await expect(page.locator('.seal-tilt')).toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(layer).toHaveCount(1)
  await page.goto('/kontak')
  const input = page.getByLabel('Nama lengkap')
  await input.focus()
  await input.click()
  expect(await hasInk()).toBe(false)
})

async function prepareHero(page: Page) {
  const hero = page.locator('.hero-art')
  const count = Number(await hero.getAttribute('data-count')),
    seconds = Number(await hero.getAttribute('data-seconds'))
  expect(count).toBeGreaterThanOrEqual(1)
  expect(count).toBeLessThanOrEqual(6)
  expect(seconds).toBeGreaterThanOrEqual(2)
  expect(seconds).toBeLessThanOrEqual(30)
  const images = page.locator('.hero-picture')
  await expect(images).toHaveCount(count)
  await expect
    .poll(() =>
      images
        .locator('img')
        .evaluateAll((photos) => photos.every((p) => (p as HTMLImageElement).naturalWidth > 0)),
    )
    .toBeTruthy()
  return { images, count, seconds }
}

test('sentuhan di ponsel tetap dapat menggeser sorotan tanpa efek kursor', async ({ browser, baseURL }) => {
  const phone = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    baseURL,
    reducedMotion: 'no-preference',
    viewport: { width: 375, height: 780 },
  })
  try {
    const page = await phone.newPage()
    await page.goto('/')
    await expect(page.locator('.celebration-cursor')).toHaveCount(0)
    const { images, count } = await prepareHero(page)
    await expect(images.first()).toHaveClass(/current/)
    const client = await phone.newCDPSession(page)
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 310, y: 450 }] })
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150, y: 460 }] })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(images.nth(1 % count)).toHaveClass(/current/)
    await expect(page.locator('h1')).toContainText('SD Negeri 3 Wolasi')
    await expect(page.locator('.celebration-cursor')).toHaveCount(0)
    const lab = page.locator('.ag-panel').nth(1)
    await lab.tap()
    await expect(lab).toHaveAttribute('aria-current', 'true')
    await expect(page).toHaveURL(/\/$/)
    await page.waitForTimeout(600)
    await lab.tap()
    await expect(page).toHaveURL(/fasilitas\/laboratorium-komputer$/)
    await page.goto('/galeri')
    await page.locator('.gallery-card').first().tap()
    await expect(page.getByRole('dialog')).toContainText('1 dari')
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 290, y: 400 }] })
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 135, y: 410 }] })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(page.getByRole('dialog')).toContainText('2 dari')
  } finally {
    await phone.close()
  }
})

test('foto pembuka berganti otomatis tanpa memindahkan judul dan aksi', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const { images, count, seconds } = await prepareHero(page)
  await expect(page.locator('.hero button')).toHaveCount(0)
  const heading = page.locator('h1')
  await page.evaluate(() => document.fonts.ready)
  const bounds = await heading.boundingBox()
  const picture = images.nth(1 % count)
  await expect(picture).toHaveClass(/current/, { timeout: seconds * 1000 + 6500 })
  await expect(picture).toHaveAttribute('aria-hidden', 'false')
  await expect(heading).toContainText('SD Negeri 3 Wolasi')
  expect(await heading.boundingBox()).toEqual(bounds)
  await expect(page.locator('.hero-actions a')).toHaveAttribute('href', '/profil')
  await expect(page.locator('.hero .seal-grade')).toHaveText('B')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(Math.min(seconds * 1000 + 250, 9250))
  await expect(picture).toHaveClass(/current/)
})

test('sambutan kepala sekolah dapat diperluas sebelum profil', async ({ page }) => {
  await page.goto('/')
  const letter = page.locator('#sambutan')
  await expect(letter.getByRole('heading')).toHaveText('Sambutan Kepala Sekolah')
  await expect(page.locator('#sambutan + #tentang')).toHaveCount(1)
  await expect(letter.locator('.principal-card img')).toBeVisible()
  await expect(letter.locator('.principal-card figcaption')).toBeVisible()
  await expect(letter).not.toContainText('Nama, foto, dan sambutan ini hanya contoh.')
  const summary = letter.locator('summary')
  if (await summary.count()) {
    await summary.focus()
    await page.keyboard.press('Enter')
    await expect(letter.locator('details[open]')).toHaveCount(1)
    await expect(letter.locator('details p').first()).toBeVisible()
    await summary.click()
    await expect(letter.locator('details[open]')).toHaveCount(0)
  }
})

test('header hilang saat membuka peta atau mendaftar dan muncul lagi saat kembali', async ({ page }) => {
  const header = page.locator('.site-header')
  for (const [source, destination] of [
    ['/kontak', '/petunjuk-arah'],
    ['/ppdb', '/ppdb/daftar'],
  ]) {
    await page.goto(source)
    await expect(header).toBeVisible()
    await page.locator(`main a[href="${destination}"]`).first().click()
    await expect(page).toHaveURL(destination)
    await expect(header).toHaveCount(0)
    await page.locator(`main a[href="${source}"]`).first().click()
    await expect(page).toHaveURL(source)
    await expect(header).toBeVisible()
  }
})

test('petunjuk arah, peta, salin alamat dan pilihan perjalanan', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/kontak')
  await page.getByRole('link', { name: 'Petunjuk Arah' }).click()
  await expect(page).toHaveURL(/petunjuk-arah$/)
  await expect(page.locator('.map-frame')).toHaveAttribute('data-map-status', 'ready')
  await expect(page.locator('.leaflet-control-attribution')).toContainText('OpenStreetMap')
  const pin = page.locator('.school-pin')
  await expect(pin).toBeVisible()
  const before = await pin.boundingBox()
  await page.getByRole('button', { name: 'Perbesar peta' }).click()
  await expect(page.locator('.leaflet-tile[src*="/14/"]').first()).toBeAttached()
  const after = await pin.boundingBox()
  expect(Math.abs((before?.x || 0) - (after?.x || 0))).toBeLessThan(4)
  await page.getByRole('button', { name: 'Pusatkan ke sekolah' }).click()
  await expect(page.locator('.leaflet-tile[src*="/13/"]').first()).toBeAttached()
  await expect(page.locator('.route-note a')).toHaveAttribute(
    'href',
    'https://www.google.com/maps?q=-4.1743,122.512',
  )
  const maps = page.locator('.directions-open')
  for (const [label, mode] of [
    ['Motor', 'two-wheeler'],
    ['Jalan kaki', 'walking'],
    ['Mobil', 'driving'],
  ]) {
    await page.locator('.transport').getByText(label, { exact: true }).click()
    const href = new URL((await maps.getAttribute('href')) || '')
    expect(href.origin).toBe('https://www.google.com')
    expect(href.searchParams.get('travelmode')).toBe(mode)
    expect(href.searchParams.get('destination')).toBe(
      [content.school.latitude, content.school.longitude].join(','),
    )
  }
  await page.getByRole('button', { name: 'Salin alamat' }).click()
  await expect(page.getByText('Alamat disalin')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Desa Aoma')
})

test('alamat dan rute tetap tersedia jika peta gagal dimuat', async ({ page }) => {
  let offline = true
  await page.route(tilePattern, (route) => (offline ? route.abort() : route.fallback()))
  await page.goto('/petunjuk-arah')
  await expect(page.locator('.map-frame')).toHaveAttribute('data-map-status', 'error')
  await expect(page.locator('.route-destination')).toContainText('Desa Aoma')
  await expect(page.locator('.directions-open')).toBeVisible()
  offline = false
  await page.getByRole('button', { name: 'Coba lagi' }).click()
  await expect(page.locator('.map-frame')).toHaveAttribute('data-map-status', 'ready')
})

test('nama dan potret contoh tidak digunakan bersama identitas resmi', () => {
  const empty = { principal_name: null, welcome_message: null }
  const placeholder = welcomeContent(empty, [])
  expect(placeholder.example).toBe(true)
  expect(placeholder.picture).toBe('kepala-sekolah-contoh')
  const approved = welcomeContent({ ...empty, welcome_message: 'Sambutan resmi' }, [])
  expect(approved.example).toBe(false)
  expect(approved.isDraft).toBe(false)
  expect(approved.picture).toBeFalsy()
  expect(approved.name).toBeFalsy()
  const team = [{ name: 'Nama uji', role: 'Kepala Sekolah', image: 'foto-resmi' }]
  expect(welcomeContent(empty, team).picture).toBe('foto-resmi')
  const changed = welcomeContent({ ...empty, principal_name: 'Nama pengganti' }, team)
  expect(changed.name).toBe('Nama pengganti')
  expect(changed.picture).toBeFalsy()
})

async function holdRequest(page: Page, matches: (url: URL) => boolean) {
  let resume!: () => void
  const pending = new Promise<void>((resolve) => {
    resume = resolve
  })
  await page.route(matches, async (route) => {
    await pending
    await route.continue()
  })
  return resume
}

test('indikator tetap tampil saat tautan berita menunggu hasil pemeriksaan alamat', async ({ page }) => {
  const resume = await holdRequest(page, (url) => url.pathname.startsWith('/berita/'))
  const screen = page.locator('body > #page-loading')
  try {
    await page.goto('/berita')
    await expect(screen).toBeHidden()
    await page.locator('.latest-headline').click()
    await expect(screen).toBeVisible()
    await expect(screen).toHaveCSS('opacity', '1')
  } finally {
    resume()
  }
  await expect(page.locator('.article-page h1')).toBeVisible()
  await expect(screen).toBeHidden()
})

test('loading tetap di tengah layar ketika sidebar menutup sampai halaman PPDB siap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const showPage = await holdRequest(page, (url) => url.pathname === '/ppdb')
  const screen = page.locator('body > #page-loading')
  await page.goto('/cari')
  await expect(screen).toBeHidden()
  const showImage = await holdRequest(
    page,
    (url) => url.pathname === '/_next/image' || url.pathname.startsWith('/media/'),
  )
  try {
    await page.getByRole('button', { name: 'Buka menu' }).click()
    const drawer = page.locator('#mobile-menu')
    await expect(drawer).toHaveAttribute('data-state', 'opened')
    await drawer.getByRole('link', { name: 'Info PPDB' }).click()
    await expect(screen).toBeVisible()
    await expect(screen).toHaveCSS('position', 'fixed')
    await expect(screen).toHaveCSS('opacity', '1')
    const content = screen.locator('.page-loading-content')
    const before = await content.boundingBox()
    await expect(drawer).not.toHaveAttribute('open')
    expect(await content.boundingBox()).toEqual(before)
    expect(await screen.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 })
    expect(before!.x + before!.width / 2).toBeCloseTo(195, 0)
    expect(before!.y + before!.height / 2).toBeCloseTo(422, 0)
    expect(await screen.evaluate((el) => el.contains(document.elementFromPoint(195, 422)))).toBe(true)
    showPage()
    await expect(page).toHaveURL('/ppdb')
    await expect(page.locator('h1')).toContainText('Penerimaan')
    await expect(page.locator('.page-image img')).toHaveJSProperty('complete', false)
    await expect(screen).toHaveAttribute('data-finishing', '')
    await expect(screen).toBeVisible()
    expect(await content.boundingBox()).toEqual(before)
  } finally {
    showPage()
    showImage()
  }
  await expect(screen).toBeHidden()
  await expect(page.locator('[data-page-loading]')).toHaveCount(0)
})

test('loading tanpa gerakan saat membuka formulir dan hilang setelah render', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/ppdb')
  const resume = await holdRequest(page, (url) => url.pathname === '/ppdb/daftar')
  const screen = page.locator('#page-loading')
  try {
    await page.getByRole('link', { name: 'Daftar online', exact: true }).click()
    await expect(screen).toBeVisible()
    await expect(screen.locator('.page-loading-leaf')).toHaveCSS('animation-name', 'none')
    await expect(screen).toHaveCSS('pointer-events', 'auto')
  } finally {
    resume()
  }
  await expect(page.getByRole('heading', { name: 'Daftar online', exact: true })).toBeVisible()
  await expect(screen).toBeHidden()
  await expect(screen).toHaveCSS('pointer-events', 'none')
})

test('indikator muat tidak menghalangi akses dan hilang sesudah gambar siap', async ({ page }) => {
  const complete = await holdRequest(
    page,
    (url) => url.pathname === '/_next/image' && url.searchParams.get('url') === '/images/bergabung.webp',
  )
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const bar = page.locator('.load-progress')
  try {
    await expect(bar).toHaveClass(/visible/)
    await expect(bar).toHaveCSS('pointer-events', 'none')
    await page.getByRole('button', { name: 'Profil', exact: true }).click()
    await expect(page.locator('#profile-links')).toBeVisible()
  } finally {
    complete()
  }
  await expect(bar).toHaveAttribute('data-complete', 'true')
  await expect(bar).toHaveCSS('opacity', '0')
})

test('karya, filter, pencarian, puisi, dan pencarian utama', async ({ page }) => {
  await page.goto('/karya')
  await expect(page.getByRole('heading', { name: 'Ruang Karya' })).toBeVisible()
  await page.getByRole('button', { name: 'Puisi', exact: true }).click()
  await expect(page.locator('.work-card')).toHaveCount(1)
  await page.getByRole('searchbox', { name: 'Cari karya' }).fill('tes-kosong')
  await expect(page.getByText('Karya tidak ditemukan')).toBeVisible()
  await page.getByRole('button', { name: 'Tampilkan semua karya' }).click()
  await page.locator('.work-card').filter({ hasText: 'Pagi di Aoma' }).click()
  await expect(page.getByRole('heading', { name: 'Pagi di Aoma' })).toBeVisible()
  await expect(page.getByText(/Burung kecil di ujung dahan/)).toBeVisible()
  await expect(page.locator('.work-notice')).toContainText('contoh')
  await page.goto('/cari?q=pecahan')
  await expect(page.getByRole('link', { name: /Satu Lingkaran, Banyak Bagian/ })).toBeVisible()
})

test('akses privat, status publik, dan penolakan mutasi lintas situs', async ({ request, baseURL }) => {
  for (const path of ['/dashboard', '/dashboard/fasilitas/baru', '/dashboard/pengguna', '/dashboard/pesan']) {
    const res = await request.get(path, { maxRedirects: 0 })
    expect(res.status()).toBe(307)
    expect(res.headers()['location']).toMatch(/\/login$/)
    expect(res.headers()['cache-control']).toContain('no-store')
  }
  for (const part of ['fasilitas', 'karya', 'sambutan', 'guru', 'pengguna', 'upload', 'galeri', 'pesan']) {
    const res = await request.post('/api/dashboard/' + part, {
      headers: { origin: baseURL! },
      data: { action: 'save' },
    })
    expect(res.status(), part).toBe(401)
  }
  const facilityUpload = await request.post('/api/dashboard/fasilitas', {
    headers: { origin: baseURL! },
    multipart: {
      data: JSON.stringify({ action: 'save', values: {} }),
      image: { name: 'contoh.webp', mimeType: 'image/webp', buffer: Buffer.from('contoh') },
    },
  })
  expect(facilityUpload.status()).toBe(401)
  const foreign = await request.post('/api/akses', {
    headers: { origin: 'https://example.invalid' },
    data: { action: 'keluar' },
  })
  expect(foreign.status()).toBe(403)
  expect((await request.get('/media/contoh')).status()).toBe(404)
})
test('sidebar kanan, lengkung saat bergerak, fokus, submenu dan pengurangan gerak', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/karya')
  const toggle = page.getByRole('button', { name: 'Buka menu' })
  const drawer = page.locator('#mobile-menu')
  await expect(page.locator('.nav-tools .search-toggle')).not.toBeVisible()
  await toggle.click()
  await expect(drawer).toBeVisible()
  await expect(drawer.getByRole('link', { name: 'Cari di situs' })).toBeVisible()
  await expect(drawer).toHaveAttribute('data-state', 'opened')
  const box = await drawer.locator('.drawer-sheet').boundingBox()
  expect(box!.x).toBeGreaterThan(25)
  expect(box!.x + box!.width).toBeCloseTo(390, 0)
  const settled = await drawer.locator('.drawer-edge path').getAttribute('d')
  await drawer.getByRole('button', { name: 'Profil', exact: true }).click()
  await expect(drawer.getByRole('link', { name: 'Sejarah Sekolah' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect
    .poll(() => drawer.locator('.drawer-edge path').getAttribute('d'), { intervals: [15, 30, 45, 60] })
    .not.toBe(settled)
  await expect(drawer).not.toBeVisible()
  await expect(toggle).toBeFocused()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await toggle.click()
  await expect(drawer).toHaveAttribute('data-state', 'opened')
  await page.mouse.click(5, 150)
  await expect(drawer).not.toBeVisible()
})

test('lokasi otomatis saat masuk, moda, popup rute dan hapus titik', async ({ page, context }) => {
  await context.setGeolocation({ latitude: -4.117023, longitude: 122.490012, accuracy: 17 })
  await context.grantPermissions(['geolocation'])
  const seen: string[] = []
  await page.route('**/api/rute', async (route) => {
    const request = route.request()
    expect(request.method()).toBe('POST')
    const body = request.postDataJSON()
    expect(body.latitude).toBe(-4.117)
    expect(body.longitude).toBe(122.49)
    seen.push(body.mode)
    const seconds: Record<string, number> = { driving: 1560, 'two-wheeler': 1470, walking: 12000 }
    await route.fulfill({
      json: {
        points: [
          [-4.117, 122.49],
          [-4.14, 122.502],
          [-4.16, 122.49],
          [-4.1903, 122.5088],
        ],
        duration: seconds[body.mode],
        distance: 14332,
        startGap: 0,
        endGap: 1818,
      },
    })
  })
  const response = await page.goto('/petunjuk-arah')
  expect(response?.headers()['permissions-policy']).toContain('geolocation=(self)')
  const panel = page.locator('.directions')
  await expect(panel).toHaveAttribute('data-route-state', 'ready')
  await expect(page.locator('.journey-origin')).toBeVisible()
  await expect(page.locator('.journey-road')).toBeVisible()
  await expect(page.locator('.journey-gap')).toBeVisible()
  await expect(page.locator('.journey-popup')).toBeVisible()
  await expect(page.locator('.trip-warning')).toContainText('belum terpetakan')
  await expect(page.locator('.route-popup-info')).toHaveText('26 mnt · 14,3 km')
  await expect(page.locator('.route-card .trip-estimate')).toHaveCount(0)
  expect(await page.locator('.route-card').innerText()).not.toMatch(/26 mnt|14,3 km/)
  expect(seen).toEqual(['driving'])
  expect(
    new URL((await page.locator('.directions-open').getAttribute('href'))!).searchParams.get('origin'),
  ).toBe('-4.117,122.49')
  await page.getByLabel('Tutup rincian rute').click()
  await expect(page.locator('.journey-popup')).toHaveCount(0)
  await page.locator('.journey-hit').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.journey-popup')).toBeVisible()
  for (const label of ['Motor', 'Jalan kaki', 'Mobil']) {
    await page.locator('.transport').getByText(label, { exact: true }).click()
    await expect(panel).toHaveAttribute('data-route-state', 'ready')
    await expect(page.locator('.journey-popup')).toHaveCount(1)
    await expect(page.locator('.route-popup-info strong')).toHaveText(
      (label === 'Motor' ? '25 mnt' : label === 'Jalan kaki' ? '3 jam 20 mnt' : '26 mnt') + ' · 14,3 km',
    )
  }
  expect(seen).toEqual(['driving', 'two-wheeler', 'walking'])
  await page.getByLabel('Hapus titik awal').click()
  await expect(panel).toHaveAttribute('data-route-state', 'idle')
  await expect(page.locator('.journey-road,.journey-popup,.journey-gap,.journey-origin')).toHaveCount(0)
  expect((await page.locator('.directions-open').getAttribute('href'))!).not.toContain('origin=')
})
test('tanpa izin lokasi tetap dapat memilih titik awal dan mencoba ulang', async ({ page }) => {
  await page.setViewportSize({ width: 365, height: 810 })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition(_: unknown, fail: (error: { code: number }) => void) {
          fail({ code: 1 })
        },
      },
    })
  })
  let count = 0
  await page.route('**/api/rute', async (route) => {
    count++
    if (count === 1) {
      await route.fulfill({ status: 503, json: { message: 'Tes rute gagal' } })
      return
    }
    const data = route.request().postDataJSON()
    await route.fulfill({
      json: {
        points: [
          [data.latitude, data.longitude],
          [-4.183, 122.502],
          [-4.1743, 122.512],
        ],
        duration: 755,
        distance: 1234,
        startGap: 0,
        endGap: 0,
      },
    })
  })
  await page.goto('/petunjuk-arah')
  await expect(page.locator('.map-frame')).toHaveAttribute('data-map-status', 'ready')
  await expect(page.locator('.trip-hint')).toHaveText('Sekolah tidak menyimpan lokasi Anda.')
  await expect(page.locator('.trip-warning')).toContainText('Izin lokasi ditolak')
  expect(count).toBe(0)
  await page.getByRole('button', { name: 'Pilih titik awal di peta' }).click()
  await expect(page.locator('.map-cross')).toBeVisible()
  await page.locator('.school-map').click({ position: { x: 64, y: 224 } })
  await expect(page.getByText(/Tes rute gagal/)).toBeVisible()
  await page.getByRole('button', { name: 'Hitung ulang' }).click()
  await expect(page.locator('.journey-popup')).toBeVisible()
  await expect(page.locator('.journey-gap')).toHaveCount(0)
  await expect(page.locator('.origin-selected')).toContainText('Titik awal pilihan')
  expect(count).toBe(2)
})
test('validasi rute menolak koordinat keliru dan tujuan bebas', async ({ request }) => {
  for (const data of [
    { latitude: 141, longitude: 120, mode: 'driving' },
    { latitude: -4, longitude: 120, mode: 'bus' },
    { latitude: -4, longitude: 120, mode: 'walking', destination: [-4.1, 120] },
  ]) {
    const resp = await request.post('/api/rute', { data })
    expect(resp.status()).toBe(400)
    expect(resp.headers()['cache-control']).toContain('no-store')
  }
})

test('permintaan lokasi hanya di Petunjuk Arah dan diulang saat kembali serta muat ulang', async ({
  page,
  context,
}) => {
  const origins: number[] = []
  await context.setGeolocation({ latitude: -4.12, longitude: 122.49, accuracy: 11 })
  await context.grantPermissions(['geolocation'])
  await page.route('**/api/rute', async (route) => {
    const data = route.request().postDataJSON()
    origins.push(data.latitude)
    await route.fulfill({
      json: {
        points: [
          [data.latitude, data.longitude],
          [-4.14, 122.502],
          [-4.1743, 122.512],
        ],
        duration: 55,
        distance: 840,
        startGap: 0,
        endGap: 0,
      },
    })
  })
  await page.goto('/kontak')
  const locationLink = page.getByRole('link', { name: 'Petunjuk Arah' })
  await expect(locationLink).toBeVisible()
  expect(origins).toHaveLength(0)
  await locationLink.click()
  await expect(page.locator('.journey-popup')).toBeVisible()
  expect(origins).toEqual([-4.12])
  await page.locator('.route-back').click()
  await expect(locationLink).toBeVisible()
  await context.setGeolocation({ latitude: -4.13, longitude: 122.49, accuracy: 11 })
  await page.goBack()
  await expect(page.locator('.journey-road')).toBeVisible()
  await expect(page.locator('.journey-popup')).toBeVisible()
  expect(origins).toEqual([-4.12, -4.13])
  await context.setGeolocation({ latitude: -4.14, longitude: 122.49, accuracy: 11 })
  await page.reload()
  await expect(page.locator('.journey-popup')).toBeVisible()
  expect(origins).toEqual([-4.12, -4.13, -4.14])
})
test('membatalkan pencarian lokasi mengabaikan balasan perangkat yang terlambat', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition(success: PositionCallback) {
          window.addEventListener(
            'gps-test',
            () =>
              success({
                coords: { latitude: -4.11, longitude: 122.47, accuracy: 12 },
              } as GeolocationPosition),
            { once: true },
          )
        },
      },
    })
  })
  let requests = 0
  await page.route('**/api/rute', async (r) => {
    requests++
    await r.abort()
  })
  await page.goto('/petunjuk-arah')
  await page.getByRole('button', { name: 'Batalkan pencarian lokasi' }).click()
  await page.evaluate(() => window.dispatchEvent(new Event('gps-test')))
  await expect(page.locator('.directions')).toHaveAttribute('data-route-state', 'idle')
  await expect(page.getByRole('button', { name: 'Gunakan lokasi saya' })).toBeVisible()
  await expect(page.locator('.journey-road')).toHaveCount(0)
  expect(requests).toBe(0)
})

test('PPDB memisahkan akses orang tua dan panitia serta membatasi PIN 8 angka', async ({ page, request }) => {
  await page.goto('/ppdb')
  await expect(page.getByRole('link', { name: 'Daftar online', exact: true })).toHaveAttribute(
    'href',
    '/ppdb/daftar',
  )
  await page.getByRole('link', { name: 'Cek status', exact: true }).click()
  await expect(page).toHaveURL(/\/ppdb\/status$/)
  const origin = new URL(page.url()).origin
  const code = 'WLS-2027-000000000000'
  const id = '00000000-0000-4000-8000-000000000000'
  const field = page.locator('#status-pin'),
    submit = page.getByRole('button', { name: 'Cek status', exact: true })
  await page.locator('#status-code').fill(code)
  await expect(field).toHaveAttribute('inputmode', 'numeric')
  await expect(field).toHaveAttribute('maxlength', '8')
  await field.pressSequentially('abc-+')
  await expect(field).toHaveValue('')
  await field.pressSequentially('0159427')
  await expect(submit).toBeDisabled()
  await field.press('3')
  await expect(submit).toBeEnabled()
  await field.press('4')
  await expect(field).toHaveValue('01594273')
  await expect(submit).toBeDisabled()
  await page.getByRole('button', { name: 'Lupa PIN?' }).click()
  await expect(page.locator('#forgot-code')).toHaveValue(code)
  await expect(page.locator('#forgot-email')).toHaveCount(0)
  const unknownCode = 'WLS-2027-000000000001'
  const bypass = await request.post('/api/ppdb/keluarga', {
    headers: { origin },
    data: { action: 'forgot', email: 'wali@example.invalid', code },
  })
  expect(bypass.status()).toBe(403)
  expect(bypass.headers()['cache-control']).toContain('no-store')
  expect(await bypass.json()).toEqual({ message: 'Periksa kembali nomor pendaftaran sebelum melanjutkan.' })
  let checks = 0
  await page.route('**/api/ppdb/keluarga', (route) => {
    const payload = route.request().postDataJSON()
    if (payload.action === 'verify_code') {
      checks++
      if (payload.code === unknownCode)
        return route.fulfill({ status: 404, json: { message: 'Nomor pendaftaran tidak ditemukan.' } })
      expect(payload).toEqual({ action: 'verify_code', code })
      return route.fulfill({ status: 200, json: { message: 'Nomor pendaftaran ditemukan.' } })
    }
    expect(payload).toEqual({ action: 'forgot', email: 'wali@example.invalid', code })
    return route.fulfill({
      status: 202,
      json: { message: 'Tunggu konfirmasi admin atau operator di email wali.' },
    })
  })
  const verify = page.getByRole('button', { name: 'Periksa nomor' })
  await page.locator('#forgot-code').fill(unknownCode)
  await verify.click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('tidak ditemukan')
  await expect(page.locator('#forgot-email')).toHaveCount(0)
  await page.locator('#forgot-code').fill(code)
  await verify.click()
  await expect(page.locator('#forgot-email')).toBeFocused()
  await page.getByRole('button', { name: 'Ubah', exact: true }).click()
  await expect(page.locator('#forgot-email')).toHaveCount(0)
  await verify.click()
  await page.locator('#forgot-email').fill('wali@example.invalid')
  expect(checks).toBe(3)
  await page.getByRole('button', { name: 'Kirim permintaan' }).click()
  await expect(page.getByRole('dialog')).toContainText('Tunggu konfirmasi')
  expect(page.url()).not.toContain(code)
  const admin = await request.post('/api/ppdb/panitia', {
    headers: { origin },
    data: { action: 'approve_recovery', confirmed: true, id },
  })
  expect(admin.status()).toBe(401)
  const periodDelete = await request.post('/api/ppdb/panitia', {
    headers: { origin },
    data: { action: 'delete_period', id, revision: 1, confirmed: true },
  })
  expect(periodDelete.status()).toBe(401)
  const getFile = await request.get('/api/ppdb/berkas/' + id)
  expect(getFile.status()).toBe(401)
  expect(getFile.headers()['cache-control']).toContain('no-store')
  for (const pin of ['asyir123', '1234567', '123456789', '12457890 ']) {
    const res = await request.post('/api/ppdb/keluarga', {
      headers: { origin },
      data: { action: 'login', code, pin },
    })
    expect(res.status()).toBe(400)
  }
  const res = await request.post('/api/ppdb/keluarga', {
    headers: { origin },
    data: { action: 'create', consent: false },
  })
  expect(res.status()).toBe(400)
})
test('pemulihan PIN menunggu konfirmasi dua isian dan membersihkan URL', async ({ page }) => {
  const value = 'a'.repeat(64)
  let count = 0
  await page.route('**/api/ppdb/keluarga', (route) => {
    count++
    expect(route.request().postDataJSON()).toEqual({ action: 'recover', token: value, pin: '01672192' })
    return route.fulfill({ status: 200, json: { message: 'PIN berhasil diperbarui.' } })
  })
  await page.goto('/ppdb/pulihkan#token=' + value)
  const save = page.getByRole('button', { name: 'Simpan PIN baru' })
  await expect(save).toBeDisabled()
  expect(page.url()).not.toContain(value)
  await page.locator('#recover-pin').fill('01672192')
  await page.locator('#recover-repeat').fill('01672191')
  await expect(save).toBeDisabled()
  expect(count).toBe(0)
  await page.locator('#recover-repeat').fill('01672192')
  await save.click()
  await expect(page.getByRole('heading', { name: 'PIN berhasil diperbarui' })).toBeVisible()
  expect(count).toBe(1)
})
test('galeri masonry mengalir tanpa tumpang tindih pada dua dan tiga kolom', async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 860 })
    await page.goto('/galeri')
    const gallery = page.locator('[data-layout=masonry]')
    await expect(gallery).toBeVisible()
    await expect(page.locator('#page-loading')).toBeHidden()
    await expect(gallery).toHaveCSS('column-count', width > 920 ? '3' : '2')
    const boxes = await gallery
      .locator('.gallery-card')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
    expect(new Set(boxes.map((b) => Math.round(b.height))).size).toBeGreaterThan(1)
    expect(new Set(boxes.map((b) => Math.round(b.x))).size).toBe(width > 920 ? 3 : 2)
    boxes.forEach((a, i) =>
      boxes
        .slice(i + 1)
        .forEach((b) =>
          expect(
            a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1,
          ).toBeTruthy(),
        ),
    )
    await gallery.locator('.gallery-card').first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
  }
})

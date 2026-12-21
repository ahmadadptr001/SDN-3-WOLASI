import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { answerQuestion, type SchoolHelp } from '../src/lib/school-help'

const cookiePanel = (page: Page) => page.getByRole('region', { name: 'Pilihan cookie' })
const settings = (page: Page) => page.getByRole('button', { name: 'Pengaturan cookie', exact: true })
const launcher = (page: Page) => page.getByRole('button', { name: 'Buka chat dengan Wola' })
const chat = (page: Page) => page.getByRole('dialog', { name: 'Wola', exact: true })
const filter = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Kategori galeri' }).getByRole('button', { name, exact: true })
const galleryCookie = async (page: Page) =>
  (await page.context().cookies()).find((c) => c.name === 'wolasi-galeri')

test('cookie Galeri hanya aktif setelah persetujuan dan bisa dicabut melalui footer', async ({ page }) => {
  await page.goto('/galeri')
  await expect(cookiePanel(page)).toBeVisible()
  await filter(page, 'Fasilitas').click()
  expect(await galleryCookie(page)).toBeUndefined()
  await cookiePanel(page).getByText('Terima semua').click()
  await filter(page, 'Kegiatan').click()
  expect(await galleryCookie(page)).toMatchObject({ value: 'Kegiatan', sameSite: 'Lax', path: '/galeri' })
  await page.reload()
  await expect(filter(page, 'Kegiatan')).toHaveAttribute('aria-pressed', 'true')
  await expect(cookiePanel(page)).toHaveCount(0)
  await page.goto('/profil')
  await settings(page).click()
  await expect(cookiePanel(page)).toContainText('Cookie opsional diizinkan')
  await page.keyboard.press('Escape')
  await expect(settings(page)).toBeFocused()
  expect(await galleryCookie(page)).toBeDefined()
  await settings(page).click()
  await cookiePanel(page).getByText('Tolak semua').click()
  expect(await galleryCookie(page)).toBeUndefined()
  await page.goto('/galeri')
  await expect(settings(page)).toBeEnabled()
  await expect(cookiePanel(page)).toHaveCount(0)
  await expect(filter(page, 'Semua')).toHaveAttribute('aria-pressed', 'true')
  await filter(page, 'Fasilitas').click()
  expect(await galleryCookie(page)).toBeUndefined()
})

test('Lewati hanya berlaku di tab aktif dan tidak menyimpan kategori', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 620 })
  await page.goto('/galeri')
  await cookiePanel(page).getByRole('button', { name: 'Lewati' }).click()
  await filter(page, 'Fasilitas').click()
  expect(await galleryCookie(page)).toBeUndefined()
  await page.reload()
  await expect(settings(page)).toBeEnabled()
  await expect(cookiePanel(page)).toHaveCount(0)
  await expect(filter(page, 'Semua')).toHaveAttribute('aria-pressed', 'true')
  const second = await context.newPage()
  await second.goto('/profil')
  await expect(cookiePanel(second)).toBeVisible()
  await cookiePanel(second).getByText('Tolak semua').click()
  await settings(page).click()
  await expect(cookiePanel(page)).toContainText('Cookie opsional ditolak')
  await cookiePanel(page).getByText('Pelajari lebih lanjut').click()
  await expect(page).toHaveURL(/kebijakan-privasi#cookie$/)
  await expect(page.locator('#cookie')).toContainText('180 hari')
})

test('situs tetap berfungsi jika penyimpanan peramban diblokir', async ({ page }) => {
  await page.addInitScript(() => {
    for (const key of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, key, {
        get() {
          throw new Error('Diblokir')
        },
      })
    }
  })
  await page.goto('/galeri')
  await cookiePanel(page).getByText('Terima semua').click()
  await expect(cookiePanel(page)).toHaveCount(0)
  await filter(page, 'Kegiatan').click()
  await expect(filter(page, 'Kegiatan')).toHaveAttribute('aria-pressed', 'true')
  expect(await galleryCookie(page)).toBeUndefined()
  await settings(page).click()
  await cookiePanel(page).getByText('Tolak semua').click()
  await expect(cookiePanel(page)).toHaveCount(0)
})

test('asisten memuat jawaban publik saat dibuka dan memproses seluruh pertanyaan di peramban', async ({
  page,
}) => {
  const requests: string[] = []
  const marker = 'ujiwolasiunik'
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (url.pathname === '/api/bantuan' || req.url().includes(marker) || req.postData()?.includes(marker))
      requests.push(req.method() + ' ' + url.pathname + url.search)
  })
  await page.goto('/')
  await expect(cookiePanel(page)).toBeVisible()
  await expect(launcher(page)).toHaveCount(0)
  await cookiePanel(page).getByText('Lewati').click()
  await expect(launcher(page)).toBeVisible()
  expect(requests).toEqual([])
  await launcher(page).click()
  const panel = chat(page)
  await expect(panel).toBeVisible()
  await panel.getByRole('button', { name: 'Jadwal PPDB' }).click()
  const answers = panel.getByRole('log').locator('.chat-answer')
  await expect(panel.getByRole('status')).toHaveText('Wola sedang mengetik…')
  await expect(answers).toHaveCount(0)
  await expect(answers.last()).toContainText(/pendaftaran|dibuka/i)
  await panel.getByRole('button', { name: 'Syarat berkas' }).click()
  await expect(answers.last()).toContainText('4 MB')
  const input = panel.getByRole('textbox')
  await input.fill('Alamat sekolahnya di mana? ' + marker)
  await input.press('Enter')
  await expect(answers.last().getByRole('link')).toHaveAttribute('href', '/petunjuk-arah')
  await input.fill('WLS-2027-ABCDEFABCDEF')
  await panel.getByRole('button', { name: 'Kirim pertanyaan' }).click()
  await expect(panel).not.toContainText('ABCDEFABCDEF')
  await expect(panel).toContainText('Pesan pribadi disembunyikan')
  await expect(panel.getByRole('status')).toHaveCount(0)
  await input.fill('pertanyaan acak ' + marker)
  await input.press('Enter')
  await expect(answers.last().getByRole('link')).toHaveAttribute('href', '/kontak#pesan')
  expect(requests).toEqual(['GET /api/bantuan'])
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie])),
  ).not.toContain(marker)
  await panel.getByRole('button', { name: 'Hapus percakapan' }).click()
  await expect(answers).toHaveCount(0)
  await panel.getByRole('button', { name: 'Fasilitas' }).click()
  await expect(answers.last().getByRole('link')).toHaveAttribute('href', '/fasilitas')
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(launcher(page)).toBeFocused()
  await expect(cookiePanel(page)).toHaveCount(0)
  await launcher(page).click()
  await expect(panel.getByRole('log')).toBeEmpty()
  await panel.getByRole('button', { name: 'Kontak sekolah' }).click()
  await answers.last().getByRole('link').click()
  await expect(page).toHaveURL(/\/kontak#pesan$/)
  await expect(panel).toHaveCount(0)
})

test('chat ponsel dapat mencoba memuat ulang, berfungsi dengan keyboard dan tidak melebar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.route('**/api/bantuan', (route) => route.fulfill({ status: 503, body: '' }), { times: 1 })
  await page.goto('/ppdb')
  await cookiePanel(page).getByText('Tolak semua').click()
  await launcher(page).click()
  const panel = chat(page)
  await expect(panel.getByRole('link', { name: 'Hubungi sekolah' })).toHaveAttribute('href', '/kontak#pesan')
  await panel.getByRole('button', { name: 'Coba lagi' }).click()
  await panel.getByRole('textbox').fill('Saya lupa PIN')
  await panel.getByRole('textbox').press('Enter')
  await expect(panel.getByRole('log').getByRole('link')).toHaveAttribute('href', '/ppdb/status')
  const checked = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(checked.violations.map((item) => [item.id, item.nodes.map((n) => n.target)])).toEqual([])
  for (const [width, height] of [
    [320, 568],
    [380, 680],
    [670, 320],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(panel.getByRole('textbox')).toBeInViewport({ ratio: 0.99 })
    await expect(panel.getByRole('button', { name: 'Tutup percakapan' })).toBeInViewport({ ratio: 0.99 })
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await panel.getByRole('button', { name: 'Tutup percakapan' }).click()
  await expect(panel).toHaveCount(0)
})

test('formulir keluarga dan peta bebas dari popup otomatis, login pengelola terpisah', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  for (const path of ['/ppdb/daftar', '/ppdb/status', '/ppdb/pulihkan', '/petunjuk-arah']) {
    await page.goto(path)
    await expect(settings(page)).toBeEnabled()
    await expect(page.locator('.visitor-dock > *')).toHaveCount(0)
    await expect(page.locator('.footer').getByRole('button', { name: 'Buka chat dengan Wola' })).toHaveCount(
      1,
    )
  }
  await page.goto('/login')
  await expect(page.locator('.visitor-dock,.school-chat,.cookie-settings')).toHaveCount(0)
})

test('jawaban sesuai topik publik, termasuk tindak lanjut PPDB dan pertanyaan sensitif', async ({
  request,
}) => {
  const response = await request.get('/api/bantuan')
  expect(response.ok()).toBeTruthy()
  expect(response.headers()['cache-control']).toContain('no-store')
  const help: SchoolHelp = await response.json()
  expect(Object.keys(help).sort()).toEqual(['facilities', 'topics'])
  for (const item of [...Object.values(help.topics), ...help.facilities.map((f) => f.answer)]) {
    expect(Object.keys(item).every((key) => ['text', 'label', 'href', 'suggestions'].includes(key))).toBe(
      true,
    )
    expect(item.text.trim().length).toBeGreaterThan(0)
    expect(item.href).toMatch(/^\/(?!\/|api|dashboard)/)
    for (const idea of item.suggestions ?? [])
      expect(answerQuestion(idea, help).topic, idea).not.toBe('unknown')
  }
  for (const [q, topic] of [
    ['Cara mendaftar di SD Negeri 3 Wolasi', 'registration'],
    ['Jadwalnya kapan?', 'period'],
    ['Syaratnya apa?', 'documents'],
    ['Ada jalur afirmasi?', 'afirmasi'],
    ['Berapa biayanya?', 'fees'],
    ['cek status pendaftaran', 'status'],
    ['Siapa kepala sekolahnya?', 'principal'],
    ['Karya guru', 'works'],
    ['berapa nomor pokok sekolah?', 'identity'],
    ['Akreditasinya?', 'accreditation'],
    ['alamat email', 'contact'],
    ['alamatnya dimana?', 'location'],
    ['bagaimana mencari bintang?', 'unknown'],
    ['Hai Wola!', 'intro'],
    ['Assalamualaikum', 'intro'],
    ['Siapa kamu?', 'intro'],
    ['Terima kasih Wola', 'thanks'],
    ['Gimana caranya?', 'registration'],
  ])
    expect(answerQuestion(q, help, 'period').topic, q).toBe(topic)
  for (const secret of ['PIN 12345678', 'nama@example.invalid', 'WLS-2027-ABABCDCDABAB', '08 1234 5678']) {
    expect(answerQuestion(secret, help).hidden).toBeTruthy()
  }
  for (const facility of help.facilities) {
    expect(answerQuestion(facility.name, help).answer.href).toBe(facility.answer.href)
  }
})

test('banner selebar layar, animasi Wola, batal mengetik, dan kembali ke pengaturan cookie', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/profil')
  const notice = cookiePanel(page)
  await expect(notice).toBeVisible()
  await notice.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)))
  for (const [width, height] of [
    [320, 568],
    [375, 812],
    [768, 950],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(launcher(page)).toHaveCount(0)
    const rect = await notice.boundingBox()
    expect(rect?.x).toBe(0)
    expect(rect?.width).toBe(width)
    expect(Math.round(rect!.y + rect!.height)).toBe(height)
    for (const name of ['Terima semua', 'Tolak semua', 'Lewati']) {
      await expect(notice.getByRole('button', { name })).toBeInViewport({ ratio: 0.99 })
    }
  }
  await notice.getByText('Lewati').click()
  await expect(launcher(page)).toBeVisible()
  await launcher(page).hover()
  await expect(launcher(page)).toHaveText('')
  await expect(launcher(page)).not.toHaveAttribute('title')
  await launcher(page).focus()
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await expect(chat(page)).toHaveCount(0)
  await launcher(page).click()
  const panel = chat(page)
  await expect(panel).toHaveCSS('animation-name', 'chat-open')
  await panel.getByRole('button', { name: 'Kontak sekolah' }).click()
  await expect(panel.getByRole('status')).toBeAttached()
  await panel.getByRole('button', { name: 'Hapus percakapan' }).click()
  await expect(panel.getByRole('log')).toBeEmpty()
  await panel.getByRole('button', { name: 'Fasilitas' }).click()
  await expect(panel.getByRole('log').getByRole('link')).toHaveAttribute('href', '/fasilitas')
  await expect(panel.getByRole('log').locator('.chat-answer')).toHaveCount(1)
  await panel.getByRole('textbox').fill('Jam belajar')
  await panel.getByRole('textbox').press('Enter')
  await expect(panel.getByRole('status')).toBeAttached()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(launcher(page)).toBeFocused()
  await launcher(page).click()
  await expect(panel.getByRole('log')).toBeEmpty()
  await panel.getByRole('button', { name: 'Tutup percakapan' }).click()
  await settings(page).click()
  await expect(launcher(page)).toHaveCount(0)
  await expect(notice).toBeVisible()
  await notice.getByRole('button', { name: 'Tutup pengaturan cookie' }).click()
  await expect(launcher(page)).toBeVisible()
})

test('pengaturan cookie sejajar di bawah identitas sekolah dan tidak menggeser tombol lain', async ({
  page,
}) => {
  await page.goto('/ppdb/status')
  const button = settings(page)
  const wola = launcher(page)
  await expect(wola).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1536, 1366, 1024, 768, 740, 430, 390, 375, 320]) {
    await page.setViewportSize({ width, height: 840 })
    const [brand, cookie, chatButton] = await Promise.all(
      [page.locator('.footer .brand'), button, wola].map((item) => item.boundingBox()),
    )
    expect(cookie!.x).toBeCloseTo(brand!.x, 0)
    expect(cookie!.y).toBeGreaterThanOrEqual(brand!.y + brand!.height + 12)
    expect(cookie!.height).toBeGreaterThanOrEqual(44)
    expect(chatButton!.height).toBe(cookie!.height)
    expect(chatButton!.x + chatButton!.width).toBeLessThanOrEqual(width)
    if (chatButton!.y === cookie!.y) {
      expect(chatButton!.x).toBeGreaterThanOrEqual(cookie!.x + cookie!.width + 8)
    } else {
      expect(chatButton!.x).toBeCloseTo(cookie!.x, 0)
      expect(chatButton!.y).toBeGreaterThanOrEqual(cookie!.y + cookie!.height + 8)
    }
  }
  const footerHeight = () => page.locator('.footer-main').evaluate((el) => el.clientHeight)
  const height = await footerHeight()
  await button.press('Enter')
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(cookiePanel(page)).toBeFocused()
  await expect(wola).toBeHidden()
  expect(await footerHeight()).toBe(height)
  await page.keyboard.press('Escape')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(button).toBeFocused()
  await expect(wola).toBeVisible()
})

test('tautan footer tidak tertutup tombol chat dan gerakan mengikuti pengaturan perangkat', async ({
  page,
}) => {
  await page.goto('/galeri')
  await cookiePanel(page).getByText('Tolak semua').click()
  await expect(launcher(page)).toHaveCSS('animation-name', 'none')
  for (const [width, height] of [
    [320, 520],
    [390, 748],
    [768, 850],
    [864, 720],
    [1024, 760],
    [1366, 820],
  ]) {
    await page.setViewportSize({ width, height })
    const covered = await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
      return Array.from(document.querySelectorAll<HTMLAnchorElement>('.copyright a'))
        .filter((a) => {
          const r = a.getBoundingClientRect()
          return !a.contains(document.elementFromPoint(r.right - 2, r.top + r.height / 2))
        })
        .map((a) => a.textContent)
    })
    expect(covered, String(width)).toEqual([])
  }
  await launcher(page).click()
  await expect(chat(page)).toHaveCSS('animation-name', 'none')
})

import { getSite } from '@/lib/supabase'
import { pageContent } from '@/lib/pages'
import { dateText, sum } from '@/lib/format'
import { activePeriod } from '@/lib/ppdb/database'
import {
  availability,
  availabilityLabels,
  defaultRequirements,
  periodTitle,
  tracks,
  trackKeys,
  trackDetails,
  type Track,
} from '@/lib/ppdb/model'
import type { HelpAnswer, SchoolHelp } from '@/lib/school-help'

export const dynamic = 'force-dynamic'

const entry = (text: string, href: string, label: string, suggestions?: string[]): HelpAnswer => ({
  text,
  href,
  label,
  suggestions,
})
const ppdb = (text: string, suggestions?: string[]) => entry(text, '/ppdb', 'Panduan PPDB', suggestions)
const contact = (text: string) => entry(text, '/kontak#pesan', 'Tanya pihak sekolah')

// Seluruh pengunjung menerima pilihan jawaban publik yang sama. Pertanyaan tetap di peramban.
export async function GET() {
  const [site, { period, online }] = await Promise.all([getSite(), activePeriod()])
  const { school: s, pages, facilities, posts, team } = site
  const state = availability(period)
  const info = pageContent(pages, 'ppdb')
  const dates = period
    ? periodTitle(period) +
      '. Pendaftaran ' +
      dateText(period.opens_on) +
      ' hingga ' +
      dateText(period.closes_on) +
      ' (WITA). Daya tampung ' +
      period.capacity +
      ' murid.'
    : ''
  const schedule = !online
    ? 'Saya belum bisa memeriksa jadwalnya. Coba buka halaman PPDB sebentar lagi atau hubungi panitia.'
    : period
      ? availabilityLabels[state] + '. ' + dates
      : 'Saat ini pendaftaran belum dibuka. Sambil menunggu jadwal dari sekolah, Anda bisa mulai menyiapkan berkas.'
  const requirements = (period?.requirements ?? defaultRequirements)
    .filter((item) => item.track === 'all')
    .map((item) => item.label)
  const principal =
    s.show_welcome &&
    (s.principal_name?.trim() || team.find((p) => p.role.trim().toLowerCase() === 'kepala sekolah')?.name)
  const latest = posts[0]
  const offered = period?.tracks ?? trackKeys
  const paths = offered.map((key) => tracks[key])
  function trackAnswer(key: Track) {
    const name = tracks[key]
    if (!offered.includes(key))
      return ppdb('Jalur ' + name + ' tidak tercantum pada periode aktif.', ['Jalur masuk'])
    const extra = (period?.requirements ?? defaultRequirements)
      .filter((item) => item.track === key)
      .map((item) => item.label)
    const docs = extra.length
      ? 'Berkas tambahan\n• ' + extra.join('\n• ')
      : 'Siapkan berkas umum yang tertera di panduan.'
    return ppdb(
      (period ? 'Jalur ' : 'Panduan awal jalur ') + name + '\n' + trackDetails[key] + '\n\n' + docs,
      ['Syarat berkas', 'Jadwal PPDB'],
    )
  }
  const answers: SchoolHelp = {
    topics: {
      period: {
        ...ppdb(schedule, ['Cara mendaftar', 'Syarat berkas', 'Jalur masuk']),
        ...(state === 'open' && { href: '/ppdb/daftar', label: 'Daftar online' }),
      },
      registration: entry(
        (state === 'open'
          ? 'Mulai dengan memilih jalur'
          : schedule + '\n\nSaat pendaftaran dibuka, pilih jalur') +
          ' dan isi formulir. Buat PIN 8 angka dan simpan nomor pendaftarannya. Setelah itu, unggah berkas lalu kirim pengajuan.',
        state === 'open' ? '/ppdb/daftar' : '/ppdb',
        state === 'open' ? 'Daftar online' : 'Panduan PPDB',
        ['Syarat berkas', 'Cek status'],
      ),
      documents: ppdb(
        (period
          ? 'Untuk semua jalur, siapkan berkas berikut.'
          : 'Mengacu pada panduan awal, Anda bisa menyiapkan berkas berikut.') +
          (requirements.length ? '\n• ' + requirements.join('\n• ') : '') +
          '\n\nBerkas tambahan tergantung jalur yang dipilih. Anda bisa mengunggah PDF, JPG, PNG, atau WebP hingga 4 MB per berkas.',
        ['Jalur masuk', 'Cara mendaftar'],
      ),
      age: ppdb(info.age, ['Jadwal PPDB', 'Syarat berkas']),
      tracks: ppdb(
        period && paths.length
          ? 'Jalur pada periode ini meliputi ' +
              paths.join(', ') +
              '. Lihat berkas khusus tiap jalur di panduan.'
          : 'Panduan awal mencakup domisili, afirmasi, dan mutasi. Sekolah akan menetapkan jalur saat membuka pendaftaran. Jalur mana yang ingin Anda pelajari?',
        paths,
      ),
      domisili: trackAnswer('domisili'),
      afirmasi: trackAnswer('afirmasi'),
      mutasi: trackAnswer('mutasi'),
      status: entry(
        'Anda bisa melihat hasil verifikasi dan keputusan panitia lewat Cek status. Masukkan nomor pendaftaran dan PIN 8 angka hanya di halaman itu.',
        '/ppdb/status',
        'Cek status',
        ['Lupa PIN'],
      ),
      pin: entry(
        'Untuk membuat PIN baru, buka Cek status lalu pilih Lupa PIN. Periksa nomor pendaftaran dan masukkan email wali. Panitia akan mengirim konfirmasi lewat email. Kalau nomor pendaftaran hilang, hubungi sekolah.',
        '/ppdb/status',
        'Buka Cek status',
        ['Kontak sekolah'],
      ),
      fees: contact(
        'Saya belum punya rincian biaya. Anda bisa menanyakannya langsung kepada pihak sekolah lewat formulir ini.',
      ),
      contact: entry(
        `Anda bisa menelepon sekolah di ${s.phone} atau mengirim email ke ${s.email}. Kalau lebih nyaman lewat formulir, gunakan tautan di bawah.`,
        '/kontak#pesan',
        'Kirim pertanyaan',
        ['Lokasi sekolah', 'Jam belajar'],
      ),
      location: entry(
        `Sekolah kami berada di ${s.address}, ${s.region}.\n\nDi Petunjuk Arah, Anda bisa memilih rute naik mobil, naik motor, atau berjalan kaki.`,
        '/petunjuk-arah',
        'Petunjuk Arah',
        ['Kontak sekolah'],
      ),
      hours: entry(
        `Jadwal belajar di ${s.name} tercatat sebagai berikut.\n${s.schedule}.\n\nUntuk jam masuk dan pulang tiap kelas, silakan hubungi sekolah.`,
        '/kontak',
        'Kontak sekolah',
      ),
      accreditation: entry(
        `${s.name} mendapat akreditasi ${s.accreditation} pada tahun ${s.accreditation_year}.`,
        '/profil/akreditasi',
        'Riwayat akreditasi',
      ),
      students: entry(
        `Ada ${sum(s.students)} murid yang terbagi dalam ${sum(s.groups)} rombongan belajar pada semester ${s.semester}. Anda bisa melihat jumlah murid per kelas di profil sekolah.`,
        '/profil#data-murid',
        'Data tiap kelas',
      ),
      staff: entry(
        `Pada semester ${s.semester}, ada ${s.teachers} guru dan ${s.staff} tenaga kependidikan di sekolah kami.`,
        '/guru',
        'Guru dan staf',
        ['Kepala sekolah'],
      ),
      principal: principal
        ? entry('Kepala sekolah kami adalah ' + principal + '.', '/#sambutan', 'Baca sambutan')
        : contact(
            'Saya belum bisa memastikan nama kepala sekolah saat ini. Silakan tanyakan langsung melalui kontak sekolah.',
          ),
      history: entry(pageContent(pages, 'sejarah').lead, '/profil/sejarah', 'Sejarah sekolah'),
      profile: entry(s.intro, '/profil', 'Profil sekolah', ['Akreditasi', 'Jumlah murid', 'Kurikulum']),
      identity: entry('NPSN ' + s.name + ' adalah ' + s.npsn + '.', '/profil', 'Identitas sekolah'),
      curriculum: entry('Sekolah kami menggunakan ' + s.curriculum + '.', '/profil', 'Profil sekolah'),
      facilities: entry(
        facilities.length
          ? 'Beberapa fasilitas sekolah kami meliputi ' +
              facilities
                .slice(0, 6)
                .map((f) => f.title)
                .join(', ') +
              '. Fasilitas mana yang ingin Anda lihat?'
          : 'Hubungi sekolah untuk menanyakan fasilitas yang tersedia.',
        '/fasilitas',
        'Lihat fasilitas',
        [...new Set(facilities.map((f) => f.title))].slice(0, 3),
      ),
      gallery: entry(
        'Dokumentasi kegiatan dan suasana belajar tersedia di Galeri. Pilih kategori dan buka gambar untuk melihat keterangannya.',
        '/galeri',
        'Buka galeri',
      ),
      works: entry(pageContent(pages, 'karya').lead, '/karya', 'Ruang Karya'),
      news: latest
        ? entry(
            'Publikasi terbaru pada ' + dateText(latest.date) + '\n' + latest.title,
            '/berita/' + latest.slug,
            'Baca publikasi',
          )
        : entry('Belum ada publikasi terbaru.', '/berita', 'Buka berita'),
      privacy: entry(
        'Gunakan Pengaturan cookie di bagian bawah halaman untuk mengubah pilihan. Pertanyaan dalam chat diproses di perangkat Anda.',
        '/kebijakan-privasi#cookie',
        'Kebijakan privasi',
      ),
    },
    facilities: facilities.map((f) => ({
      name: f.title,
      answer: entry(f.title + ' · ' + f.metric + '\n' + f.intro, '/fasilitas/' + f.slug, 'Lihat ' + f.title),
    })),
  }
  return Response.json(answers, { headers: { 'Cache-Control': 'no-store' } })
}

import type { Site } from './schema'
import { pageContent } from './pages'
import { sum } from './format'

export const staticPaths = [
  '/',
  '/profil',
  '/profil/sejarah',
  '/profil/akreditasi',
  '/fasilitas',
  '/guru',
  '/galeri',
  '/karya',
  '/berita',
  '/kontak',
  '/petunjuk-arah',
  '/ppdb',
  '/ppdb/daftar',
  '/kebijakan-privasi',
  '/syarat-ketentuan',
]
export function searchIndex({ school: s, facilities, posts, team, works, pages: content }: Site) {
  const pages = [
    [
      '/#sambutan',
      'Sambutan Kepala Sekolah',
      'Baca pesan untuk keluarga dan murid ' + s.name + '.',
      'kepala sekolah sambutan ' + (s.principal_name ?? ''),
    ],
    [
      '/profil',
      'Profil Sekolah',
      s.name + ' · NPSN ' + s.npsn + ' · ' + s.curriculum + '.',
      s.intro + ' identitas status negeri',
    ],
    [
      '/profil#data-murid',
      'Data murid dan kelas',
      sum(s.students) + ' murid dalam ' + sum(s.groups) + ' rombongan belajar.',
      'jumlah siswa statistik rombel kelas peserta didik ' + s.semester,
    ],
    ['/profil/sejarah', 'Sejarah Sekolah', pageContent(content, 'sejarah').lead, 'pendirian alumni'],
    [
      '/profil/akreditasi',
      'Akreditasi',
      'Peringkat ' + s.accreditation + ' dan riwayat penetapan akreditasi sekolah.',
      'prestasi sertifikat SK keputusan ' + s.accreditation_year,
    ],
    [
      '/ppdb',
      'PPDB dan SPMB kelas I',
      'Panduan penerimaan murid baru, usia, dan persiapan berkas.',
      'jadwal syarat masuk pendaftaran daftar siswa jalur kuota dokumen kelas satu 1',
    ],
    [
      '/ppdb/daftar',
      'Daftar online kelas I',
      'Lengkapi formulir dan berkas pendaftaran saat periode dibuka.',
      'PPDB SPMB unggah daftar jalur',
    ],
    [
      '/ppdb/status',
      'Cek status pendaftaran',
      'Lihat verifikasi dan hasil seleksi menggunakan nomor pendaftaran dan PIN.',
      'PPDB SPMB daftar ulang bukti berkas',
    ],
    [
      '/petunjuk-arah',
      'Petunjuk Arah',
      'Peta dan rute perjalanan ke ' + s.name + ' di ' + s.address + '.',
      'alamat maps google peta lokasi sekolah rute perjalanan jalan motor mobil koordinat',
    ],
    [
      '/kontak',
      'Kontak dan lokasi',
      s.address + ', ' + s.region + '.',
      'alamat telepon hp nomor telp bantuan pesan tanya arah peta maps email surel ' +
        s.email +
        ' ' +
        s.phone,
    ],
    [
      '/guru',
      'Guru dan tenaga kependidikan',
      'Tim pengajar dan layanan administrasi sekolah.',
      'pendidik staf kepala guru kelas sertifikasi ' + team.map((t) => t.name).join(' '),
    ],
    ['/fasilitas', 'Fasilitas', 'Ruang belajar serta sarana pendukung sekolah.', 'prasarana sarana'],
    ['/karya', 'Ruang Karya', pageContent(content, 'karya').lead, 'karya siswa puisi seni media belajar'],
    ['/galeri', 'Galeri', pageContent(content, 'galeri').lead, 'foto kegiatan'],
    [
      '/berita',
      'Berita dan pengumuman',
      'Kabar terbaru, pengumuman dan arsip sekolah.',
      'kegiatan publikasi informasi',
    ],
    ['/kebijakan-privasi', 'Kebijakan Privasi', 'Penggunaan data dan permintaan koreksi.', 'keamanan'],
    [
      '/syarat-ketentuan',
      'Syarat dan Ketentuan',
      'Penggunaan situs, materi ilustrasi, dan tautan eksternal.',
      'hak cipta',
    ],
  ]
  return [
    ...pages
      .filter(([url]) => s.show_welcome || url !== '/#sambutan')
      .map(([href, title, description, keywords]) => ({ href, title, description, keywords })),
    ...facilities.map((f) => ({
      href: '/fasilitas/' + f.slug,
      title: f.title,
      description: f.intro,
      keywords: f.body.join(' '),
    })),
    ...works.map((w) => ({
      href: '/karya/' + w.slug,
      title: w.title,
      description: w.excerpt,
      keywords: [w.slug, w.creator_type, w.creator, w.category, 'karya', ...w.body].join(' '),
    })),
    ...posts.map((p) => ({
      href: '/berita/' + p.slug,
      title: p.title,
      description: p.excerpt,
      keywords: p.category + ' ' + p.body.join(' '),
    })),
  ]
}

export type Result = ReturnType<typeof searchIndex>[number]
export function search(items: Result[], q: string) {
  const format = (value: string) =>
    value
      .toLocaleLowerCase('id-ID')
      .replace(/[^\p{L}\d]+/gu, ' ')
      .trim()
  const terms = format(q).split(' ').filter(Boolean)
  if (!terms.length) return []
  return items
    .map((item) => {
      const title = format(item.title)
      const body = format(item.description + ' ' + item.keywords)
      const score = terms.reduce((n, t) => n + (title.includes(t) ? 3 : body.includes(t) ? 1 : -1000), 0)
      return { ...item, score }
    })
    .filter((i) => i.score > 0)
    .sort((a, b) => b.score - a.score)
}

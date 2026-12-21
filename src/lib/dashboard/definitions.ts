import 'server-only'
import type { Field, Editor, Section, Row } from './catalog'
import { pagePath, paths, sections, description, singular, dateToday } from './catalog'
import { heroInterval, pageTitles, type PageKey } from '@/lib/pages'
import pageDefaults from '@/data/pages.json'

const f = (
  name: string,
  label: string,
  kind: Field['kind'] = 'text',
  options: Partial<Field> = {},
): Field => ({ name, label, kind, ...options })
const long = (name: string, label: string, options: Partial<Field> = {}) =>
  f(name, label, 'long', { full: true, max: 3000, ...options })
const numeric = (name: string, label: string, options: Partial<Field> = {}) =>
  f(name, label, 'number', { min: 0, max: 9999, ...options })
const image = (label = 'Gambar sampul', name = 'image', optional = false) =>
  f(name, label, 'image', { full: true, optional })
const title = f('title', 'Judul', 'text', { full: true, max: 160 })
const position = numeric('position', 'Urutan tampil', { min: 1, hint: 'Nomor kecil tampil lebih dahulu.' })
const slug = f('slug', 'Alamat halaman', 'slug', {
  full: true,
  max: 96,
  hint: 'Terisi otomatis dari judul. Gunakan huruf kecil, angka dan tanda hubung.',
})
const published = f('published', 'Terbitkan di situs', 'toggle', {
  full: true,
  hint: 'Matikan untuk menyimpan sebagai draf.',
})
const category = f('category', 'Kategori', 'text', { max: 60 })
const date = f('date', 'Tanggal terbit', 'date', {
  hint: 'Tanggal mendatang akan dijadwalkan pada pukul 00.00 WITA.',
})
const summary = long('excerpt', 'Deskripsi singkat', { max: 420 })
const story = (label: string) =>
  f('body', label, 'body', {
    full: true,
    max: 45000,
    hint: 'Gunakan satu baris kosong untuk memisahkan paragraf.',
  })
const displayName = f('display_name', 'Nama tampilan', 'text', { max: 90 })
const logo = image('Logo sekolah', 'logo', true)
export const collections = {
  akreditasi: { table: 'wolasi_accreditations', key: 'year', order: 'year', ascending: false },
  guru: { table: 'wolasi_team', key: 'id', order: 'position', ascending: true },
  fasilitas: { table: 'wolasi_facilities', key: 'slug', order: 'position', ascending: true },
  galeri: { table: 'wolasi_gallery', key: 'image', order: 'position', ascending: true },
  berita: { table: 'wolasi_posts', key: 'slug', order: 'date', ascending: false },
  karya: { table: 'wolasi_works', key: 'slug', order: 'date', ascending: false },
  pengguna: { table: 'wolasi_members', key: 'id', order: 'created_at', ascending: false },
  pesan: { table: 'wolasi_inbox', key: 'id', order: 'created_at', ascending: false },
} as const
export type Collection = keyof typeof collections
export function isCollection(value: string): value is Collection {
  return Object.hasOwn(collections, value)
}
export function isPage(value: string): value is PageKey {
  return Object.hasOwn(pageTitles, value)
}
export function isSection(value: string): value is Section {
  return Object.hasOwn(sections, value)
}
export const direct = ['profil', 'sambutan', 'ppdb', 'kontak', 'statistik'] as const
export type Direct = (typeof direct)[number]
export function isDirect(value: string): value is Direct {
  return direct.some((d) => d === value)
}

export function collectionEditor(section: Exclude<Collection, 'pesan'>, create: boolean): Editor {
  const form: Record<typeof section, Field[]> = {
    akreditasi: [
      numeric('year', 'Tahun penetapan', { min: 1900, max: 2200 }),
      f('rating', 'Peringkat', 'text', { max: 3, placeholder: 'B' }),
      f('decree', 'Nomor SK', 'text', { max: 180 }),
      numeric('score', 'Nilai', { max: 100, optional: true }),
      f('issued_on', 'Tanggal penetapan', 'date', { optional: true }),
      f('valid_until', 'Berlaku sampai', 'date', { optional: true }),
    ],
    guru: [
      f('name', 'Nama lengkap dan gelar', 'text', { max: 140 }),
      f('role', 'Jabatan', 'text', { max: 120, placeholder: 'Guru kelas I' }),
      image('Foto profil', 'image', true),
      position,
      published,
    ],
    fasilitas: [
      { ...title, label: 'Nama fasilitas' },
      slug,
      f('metric', 'Jumlah atau keterangan', 'text', { max: 90, placeholder: '1 ruang' }),
      position,
      {
        ...image('Foto fasilitas'),
        hint: 'Rasio Kartu mengikuti tampilan daftar fasilitas. Hasil edit hanya digunakan untuk fasilitas ini.',
      },
      long('intro', 'Deskripsi singkat', { max: 400 }),
      story('Deskripsi lengkap'),
      published,
    ],
    galeri: [
      { ...title, label: 'Judul gambar' },
      category,
      position,
      long('alt', 'Teks alternatif', {
        hint: 'Jelaskan isi gambar dalam satu kalimat untuk pengguna pembaca layar.',
        max: 350,
      }),
      f('is_illustration', 'Ilustrasi buatan AI', 'toggle', {
        full: true,
        hint: 'Aktifkan untuk membedakan gambar ilustrasi dari dokumentasi sekolah.',
      }),
      f('published', 'Tampilkan di Galeri', 'toggle', {
        full: true,
        hint: 'Gambar tetap dapat digunakan di halaman lain jika pilihan ini dimatikan.',
      }),
    ],
    berita: [
      title,
      slug,
      { ...category, placeholder: 'Berita, Pengumuman, atau Arsip' },
      date,
      image(),
      summary,
      story('Isi berita'),
      f('sources', 'Sumber informasi', 'links', {
        optional: true,
        labels: ['Nama sumber', 'Tautan HTTPS'],
        full: true,
      }),
      published,
    ],
    karya: [
      title,
      slug,
      { ...category, placeholder: 'Seni rupa, puisi, media belajar…' },
      { ...date, optional: true },
      f('creator_type', 'Dibuat oleh', 'select', {
        choices: [
          ['Murid', 'Murid'],
          ['Guru', 'Guru'],
          ['Sekolah', 'Kolaborasi sekolah'],
        ],
      }),
      f('creator', 'Nama atau kelompok pembuat', 'text', {
        max: 120,
        hint: 'Untuk murid, gunakan nama panggilan atau kelompok kelas dengan izin.',
      }),
      image('Gambar karya'),
      summary,
      story('Isi atau cerita di balik karya'),
      f('url', 'Tautan karya', 'url', { optional: true, full: true, placeholder: 'https://…' }),
      f('attachment', 'Lampiran PDF', 'pdf', {
        optional: true,
        full: true,
        hint: 'Maksimal 4 MB. Pastikan dokumen dapat dibagikan kepada publik.',
      }),
      f('is_example', 'Tandai sebagai contoh', 'toggle', { full: true }),
      published,
    ],
    pengguna: [
      displayName,
      f('email', 'Alamat email', 'email', { fixed: !create, max: 200 }),
      f('role', 'Peran', 'select', {
        choices: [
          ['operator', 'Operator'],
          ['admin', 'Admin'],
        ],
        hint: 'Admin bisa mengelola akun. Kedua peran bisa mengelola seluruh konten.',
      }),
      f('password', create ? 'Kata sandi sementara' : 'Atur ulang kata sandi', 'password', {
        optional: !create,
        min: 12,
        max: 72,
        hint: create
          ? 'Minimal 12 karakter. Pengguna harus menggantinya saat pertama masuk.'
          : 'Biarkan kosong agar sandi tidak berubah. Sandi sementara wajib diganti setelah masuk.',
      }),
      f('active', 'Akses aktif', 'toggle', {
        full: true,
        hint: 'Jika dinonaktifkan, pengguna tidak bisa masuk atau menyimpan perubahan.',
      }),
    ],
  }
  return {
    title: (create ? 'Tambah ' : 'Edit ') + singular[section],
    intro: description[section] || '',
    fields: form[section],
    preview: paths[section],
    notice:
      section === 'karya'
        ? 'Pastikan sekolah memiliki izin publikasi dari pembuat karya dan wali murid. Hindari NISN, alamat rumah, dan data pribadi anak.'
        : undefined,
  }
}
export function initialRow(section: Collection): Row {
  const defaults: Partial<Record<Collection, Row>> = {
    berita: { category: 'Berita', date: dateToday(), sources: [] },
    karya: { creator_type: 'Murid', is_example: false, date: dateToday() },
    pengguna: { role: 'operator', active: true },
    akreditasi: { year: new Date().getFullYear(), rating: 'B' },
    guru: { position: 10 },
    galeri: { position: 100, category: 'Sekolah', is_illustration: false },
    fasilitas: { position: 10 },
  }
  return { published: false, ...defaults[section] }
}

const single: Record<Direct, Editor> = {
  profil: {
    title: 'Profil sekolah',
    intro: 'Identitas, logo, dan informasi dasar yang tampil di beberapa halaman.',
    fields: [
      f('name', 'Nama sekolah', 'text', { max: 72 }),
      f('tagline', 'Semboyan', 'text', { max: 84 }),
      logo,
      long('intro', 'Profil singkat', { max: 1050 }),
      f('school_type', 'Status sekolah'),
      f('authority', 'Naungan'),
      numeric('founding_year', 'Tahun berdiri', { min: 1700, max: 2200 }),
      numeric('land_sqm', 'Luas lahan (m²)', { max: 99999999 }),
      f('curriculum', 'Kurikulum'),
      f('schedule', 'Waktu belajar'),
    ],
    notice: 'NPSN 40402013 merupakan identitas tetap untuk menghubungkan data sekolah.',
  },
  sambutan: {
    title: 'Sambutan kepala sekolah',
    intro: 'Atur kartu kepala sekolah dan sambutan sebelum bagian Tentang Sekolah.',
    fields: [
      f('principal_name', 'Nama kepala sekolah dan gelar', 'text', {
        optional: true,
        max: 120,
        full: true,
        placeholder: 'Nama lengkap beserta gelar',
      }),
      {
        ...image('Foto kepala sekolah', 'principal_image', true),
        hint: 'Gunakan foto potret, idealnya berasio 4:5. Foto dapat langsung diunggah dari perangkat.',
      },
      long('welcome_message', 'Kata sambutan', {
        max: 25000,
        optional: true,
        hint: 'Pisahkan paragraf dengan Enter. Paragraf pembuka akan langsung terlihat di beranda.',
      }),
      f('show_welcome', 'Tampilkan sambutan di beranda', 'toggle', { full: true }),
    ],
    notice:
      'Nama, potret, dan teks contoh dipakai saat data kepala sekolah masih kosong. Lengkapi ketiganya dengan materi yang disetujui.',
  },
  kontak: {
    title: 'Kontak dan peta',
    intro: 'Informasi ini digunakan di halaman Kontak, petunjuk arah, dan bagian bawah situs.',
    fields: [
      f('email', 'Email sekolah', 'email', { max: 200 }),
      f('phone', 'Nomor telepon', 'tel', { max: 32 }),
      long('address', 'Jalan dan desa', { max: 240 }),
      f('region', 'Kecamatan, kabupaten, provinsi, dan kode pos', 'text', { full: true, max: 260 }),
      numeric('latitude', 'Lintang (latitude)', {
        min: -90,
        max: 90,
        fractional: true,
        placeholder: '-4.1743',
      }),
      numeric('longitude', 'Bujur (longitude)', {
        min: -180,
        max: 180,
        fractional: true,
        placeholder: '122.512',
      }),
    ],
  },
  ppdb: {
    title: 'Informasi penerimaan',
    intro: 'Sampaikan pengumuman tambahan atau alamat kanal resmi sekolah.',
    fields: [
      long('admission_note', 'Pengumuman tambahan', {
        optional: true,
        hint: 'Jadwal dan daya tampung diatur pada menu Periode.',
      }),
      f('admission_url', 'Tautan pendaftaran resmi', 'url', {
        optional: true,
        full: true,
        placeholder: 'https://…',
        hint: 'Tombol pendaftaran hanya muncul bila ada tautan resmi.',
      }),
    ],
  },
  statistik: {
    title: 'Data sekolah',
    intro: 'Perbarui semester, jumlah murid, rombongan belajar, dan tenaga kependidikan.',
    fields: [
      f('semester', 'Semester', 'text', {
        full: true,
        max: 70,
        hint: 'Gunakan semester baru untuk menyimpan riwayat semester sebelumnya.',
        placeholder: 'Gasal 2026/2027',
      }),
      numeric('teachers', 'Jumlah guru'),
      numeric('staff', 'Tenaga kependidikan'),
      numeric('certified', 'Guru bersertifikat'),
      numeric('graduates', 'Guru berpendidikan S1 atau lebih'),
      numeric('classrooms', 'Ruang kelas'),
    ],
  },
}
export function singleEditor(key: Direct): Editor {
  return { ...single[key], preview: paths[key], automatic: true }
}
const sourceLabels: Record<string, string> = {
  school: 'Sekolah Kita',
  reference: 'Referensi Kemendikdasmen',
  history: 'Peraturan penamaan sekolah',
  admission: 'Peraturan SPMB',
  faq: 'Panduan nasional SPMB',
  copy: 'Arsip perubahan nama',
}
export function pageEditor(page: PageKey): Editor {
  const definitions: Record<string, Field> = {
    greeting: f('greeting', 'Sapaan', 'text', { max: 45 }),
    button: f('button', 'Teks tombol profil', 'text', { max: 34 }),
    lead: long('lead', 'Teks pengantar', { max: page === 'beranda' ? 215 : 600 }),
    slides: f('slides', 'Foto hero', 'slides', {
      full: true,
      hint: 'Atur urutan 1–6 gambar. Gambar pertama akan muncul saat halaman dibuka.',
    }),
    interval: numeric('interval', 'Jeda pergantian foto', {
      ...heroInterval,
      full: true,
      hint: 'Angka lebih kecil membuat foto berganti lebih cepat.',
    }),
    image: image(page === 'beranda' ? 'Foto Tentang Sekolah' : 'Foto pembuka'),
    banner: image('Gambar penerimaan murid', 'banner'),
    caption: f('caption', 'Teks banner penerimaan', 'text', { max: 68, full: true }),
    heading: f('heading', 'Judul bagian', 'text', { full: true }),
    history: f('history', 'Deskripsi tautan sejarah', 'text', { full: true }),
    location: f('location', 'Deskripsi tautan lokasi', 'text', { full: true }),
    visit: long('visit', 'Pesan untuk pengunjung'),
    social: f('social', 'Media sosial sekolah', 'links', {
      optional: true,
      labels: ['Nama kanal', 'Tautan HTTPS'],
      full: true,
      max: 8,
      hint: 'Masukkan akun resmi yang sudah dikonfirmasi. Tautan tampil di halaman Kontak dan kaki halaman.',
    }),
    note: long('note', 'Keterangan sumber'),
    age: long('age', 'Usia masuk kelas I'),
    documents: long('documents', 'Dokumen dan jalur masuk'),
    steps: f('steps', 'Daftar persiapan', 'lines', { full: true, labels: ['Langkah'] }),
    questions: f('questions', 'Pertanyaan yang sering diajukan', 'sections', {
      full: true,
      labels: ['Pertanyaan', 'Jawaban'],
    }),
    sections: f('sections', 'Isi bagian', 'sections', { full: true, labels: ['Judul', 'Isi'] }),
    timeline: f('timeline', 'Urutan peristiwa', 'timeline', {
      full: true,
      labels: ['Waktu', 'Peristiwa', 'Keterangan'],
    }),
  }
  const fields = Object.keys(pageDefaults[page]).map((name) =>
    page === 'sumber' ? f(name, sourceLabels[name], 'url', { full: true }) : definitions[name],
  )
  return {
    title: pageTitles[page],
    intro:
      page === 'beranda'
        ? 'Pilih foto hero, atur urutan dan jedanya, lalu sesuaikan isi beranda.'
        : 'Ubah isi halaman ini tanpa perlu menyunting kode.',
    preview: pagePath(page),
    fields,
    automatic: true,
  }
}

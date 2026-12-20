export type Role = 'admin' | 'operator'
export type Account = {
  id: string
  display_name: string
  email: string
  role: Role
  change_password: boolean
}
export type Value = string | number | boolean | string[] | string[][] | number[] | null
export type Row = Record<string, Value>
export type Picture = {
  image: string
  title: string
  alt: string
  category: string
  published: boolean
  is_illustration: boolean
}
export type Choice = readonly [string, string]
export type Field = {
  name: string
  label: string
  kind:
    | 'text'
    | 'email'
    | 'tel'
    | 'number'
    | 'long'
    | 'body'
    | 'date'
    | 'url'
    | 'image'
    | 'slides'
    | 'select'
    | 'toggle'
    | 'links'
    | 'lines'
    | 'sections'
    | 'timeline'
    | 'pdf'
    | 'slug'
    | 'password'
  optional?: boolean
  full?: boolean
  min?: number
  max?: number
  fractional?: boolean
  hint?: string
  placeholder?: string
  choices?: readonly Choice[]
  labels?: string[]
  fixed?: boolean
}
export type Editor = {
  title: string
  intro: string
  fields: Field[]
  preview?: string
  notice?: string
  automatic?: boolean
}
export const sections = {
  ringkasan: 'Ringkasan',
  pesan: 'Kotak pesan',
  beranda: 'Beranda',
  sambutan: 'Sambutan',
  profil: 'Profil sekolah',
  statistik: 'Data sekolah',
  akreditasi: 'Akreditasi',
  guru: 'Guru dan staf',
  fasilitas: 'Fasilitas',
  berita: 'Berita',
  karya: 'Karya',
  galeri: 'Galeri dan media',
  ppdb: 'Penerimaan murid',
  kontak: 'Kontak dan peta',
  halaman: 'Isi halaman',
  pengguna: 'Pengguna',
  akun: 'Akun saya',
} as const
export type Section = keyof typeof sections
export const paths: Partial<Record<Section, string>> = {
  profil: '/profil',
  beranda: '/',
  sambutan: '/#sambutan',
  statistik: '/profil#data-murid',
  akreditasi: '/profil/akreditasi',
  guru: '/guru',
  fasilitas: '/fasilitas',
  galeri: '/galeri',
  berita: '/berita',
  karya: '/karya',
  ppdb: '/ppdb',
  kontak: '/kontak',
}
export const groups: { label: string; items: Section[] }[] = [
  { label: 'Utama', items: ['ringkasan', 'pesan'] },
  { label: 'Publikasi', items: ['berita', 'karya', 'galeri'] },
  {
    label: 'Sekolah',
    items: [
      'beranda',
      'sambutan',
      'profil',
      'statistik',
      'akreditasi',
      'guru',
      'fasilitas',
      'ppdb',
      'kontak',
      'halaman',
    ],
  },
  { label: 'Pengaturan', items: ['pengguna', 'akun'] },
]
export const basePath = (section: Section) =>
  section === 'ringkasan' ? '/dashboard' : '/dashboard/' + section
export function pagePath(key: string) {
  return key === 'beranda'
    ? '/'
    : key === 'sejarah' || key === 'akreditasi'
      ? '/profil/' + key
      : key === 'sumber'
        ? '/profil'
        : '/' + key
}
export function slugify(text: string) {
  return text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 95)
    .replace(/^-+|-+$/g, '')
}
export const readable = (value: Value | undefined) =>
  value == null ? '' : Array.isArray(value) ? value.join('\n\n') : String(value)
export const dateToday = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Makassar' }).format(new Date())
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((t) => t[0])
    .join('')
    .toUpperCase()
}
export const description: Partial<Record<Section, string>> = {
  akreditasi: 'Riwayat keputusan. Peringkat dari tahun terbaru tampil pada stempel di beranda.',
  guru: 'Atur foto, nama, jabatan, dan urutan pada direktori sekolah.',
  fasilitas: 'Kelola sarana belajar, deskripsi, dan foto yang tampil di situs.',
  galeri: 'Semua gambar situs. Hanya gambar berstatus Galeri yang masuk ke halaman Galeri.',
  berita: 'Tulis kabar sekolah, jadwalkan pengumuman, atau simpan sebagai draf.',
  karya: 'Kelola karya murid dan guru beserta gambar, cerita, tautan, atau PDF.',
  pengguna: 'Atur siapa yang dapat mengelola situs dan tentukan hak aksesnya.',
  pesan: 'Baca pertanyaan dari halaman Kontak dan tandai pesan yang sudah ditindaklanjuti.',
  halaman: 'Ubah foto pembuka, pengantar, panduan, dan keterangan pada setiap halaman.',
}
export const singular: Partial<Record<Section, string>> = {
  akreditasi: 'akreditasi',
  guru: 'anggota tim',
  fasilitas: 'fasilitas',
  galeri: 'gambar',
  berita: 'berita',
  karya: 'karya',
  pengguna: 'pengguna',
}

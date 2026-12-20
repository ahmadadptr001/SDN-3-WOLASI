import { dateToday } from '@/lib/dashboard/catalog'

export const tracks = { domisili: 'Domisili', afirmasi: 'Afirmasi', mutasi: 'Mutasi' } as const
export type Track = keyof typeof tracks
export const trackKeys = Object.keys(tracks) as Track[]
export const trackDetails: Record<Track, string> = {
  domisili: 'Tempat tinggal calon murid berada di wilayah penerimaan yang ditetapkan.',
  afirmasi: 'Bagi keluarga dengan keterbatasan ekonomi atau calon murid penyandang disabilitas.',
  mutasi: 'Perpindahan tugas orang tua atau wali, atau anak guru sesuai ketentuan.',
}
export const statuses = {
  draft: 'Draf',
  submitted: 'Menunggu verifikasi',
  revision: 'Perlu perbaikan',
  verified: 'Terverifikasi',
  accepted: 'Diterima',
  reserve: 'Cadangan',
  rejected: 'Tidak diterima',
  enrolled: 'Sudah daftar ulang',
  withdrawn: 'Ditarik',
} as const
export type Status = keyof typeof statuses
export const fileLabels = { pending: 'Belum diperiksa', valid: 'Sesuai', invalid: 'Perlu perbaikan' } as const
export type FileStatus = keyof typeof fileLabels
export type Requirement = { key: string; label: string; track: 'all' | Track }
export const defaultRequirements: Requirement[] = [
  { key: 'birth', label: 'Akta kelahiran atau surat kenal lahir', track: 'all' },
  { key: 'family', label: 'Kartu keluarga (KK)', track: 'all' },
  {
    key: 'aid',
    label: 'Bukti keikutsertaan program bantuan atau dokumen pendukung afirmasi',
    track: 'afirmasi',
  },
  { key: 'transfer', label: 'Surat penugasan orang tua atau wali atau bukti anak guru', track: 'mutasi' },
]
export const periodFields =
  'id,year,name,enabled,opens_on,closes_on,correct_until,announce_on,enroll_until,capacity,tracks,requirements,instructions,revision'
export type Period = {
  id: string
  year: number
  name: string
  enabled: boolean
  opens_on: string
  closes_on: string
  correct_until: string
  announce_on: string | null
  enroll_until: string | null
  capacity: number
  tracks: Track[]
  requirements: Requirement[]
  instructions: string
  revision: number
}
export type PeriodDraft = Omit<Period, 'id' | 'revision'>
export const defaultsForPeriod = (year: number): PeriodDraft => ({
  year,
  name: 'Gelombang 1',
  enabled: false,
  opens_on: '',
  closes_on: '',
  correct_until: '',
  announce_on: null,
  enroll_until: null,
  capacity: 0,
  tracks: trackKeys,
  requirements: defaultRequirements,
  instructions: '',
})
export const periodTitle = (p: Pick<Period, 'name' | 'year'>) => p.year + '/' + (p.year + 1) + ' · ' + p.name
export function availability(p: PeriodDraft | null, today = dateToday()) {
  if (!p?.enabled) return 'inactive'
  if (today < p.opens_on) return 'scheduled'
  return today <= p.closes_on ? 'open' : 'closed'
}
export const availabilityLabels = {
  inactive: 'Belum dibuka',
  scheduled: 'Segera dibuka',
  open: 'Pendaftaran dibuka',
  closed: 'Pendaftaran ditutup',
} as const
export function requirementsFor(p: Pick<Period, 'requirements'>, track: Track) {
  return p.requirements.filter((r) => r.track === 'all' || r.track === track)
}
export function ageAtJuly(birth: string, year: number) {
  const [y, m, d] = birth.split('-').map(Number)
  if (!y || !m || !d) return null
  const months = (year - y) * 12 + 7 - m - (d > 1 ? 1 : 0)
  if (months < 0) return null
  return { years: Math.floor(months / 12), months: months % 12, total: months }
}
export function julyText(birth: string, year: number) {
  const age = ageAtJuly(birth, year)
  if (!age) return 'Periksa kembali tanggal lahir.'
  return age.years + ' tahun' + (age.months ? ' ' + age.months + ' bulan' : '') + ' pada 1 Juli ' + year
}
export const relationships = ['Ibu', 'Ayah', 'Wali'] as const
export type Family = {
  child_name: string
  birth_place: string
  birth_date: string
  gender: 'L' | 'P' | ''
  address: string
  guardian_name: string
  relationship: (typeof relationships)[number] | ''
  phone: string
  email: string
}
export const emptyFamily: Family = {
  child_name: '',
  birth_place: '',
  birth_date: '',
  gender: '',
  address: '',
  guardian_name: '',
  relationship: '',
  phone: '',
  email: '',
}
export type Recovery = {
  id: string
  application_id: string
  period_id: string
  code: string
  guardian_name: string
  email: string
  created_at: string
  state: 'pending' | 'approved'
  expires_at: string | null
}
export type AdmissionDocument = {
  id: string
  kind: string
  mime: 'image/webp' | 'application/pdf'
  size_bytes: number
  status: FileStatus
  note: string
  updated_at: string
}
export type HistoryItem = {
  id: number
  action: string
  status: Status
  note: string
  created_at: string
  actor?: string
}
export type Application = Family & {
  id: string
  code: string
  track: Track
  period_id: string
  status: Status
  revision: number
  created_at: string
  submitted_at: string | null
  updated_at: string
  consented_at: string
}
export type Details = {
  application: Application
  period: Period
  documents: AdmissionDocument[]
  history: HistoryItem[]
}
export type ListItem = Pick<
  Application,
  | 'code'
  | 'id'
  | 'child_name'
  | 'status'
  | 'track'
  | 'submitted_at'
  | 'created_at'
  | 'updated_at'
  | 'period_id'
>
export type Decision = 'return' | 'verify' | 'accept' | 'reserve' | 'reject' | 'enroll' | 'reopen' | 'cancel'
export const decisionLabel: Record<Decision, string> = {
  return: 'Minta perbaikan',
  verify: 'Selesaikan verifikasi',
  accept: 'Terima murid',
  reserve: 'Masukkan cadangan',
  reject: 'Tidak diterima',
  enroll: 'Konfirmasi daftar ulang',
  reopen: 'Tinjau ulang',
  cancel: 'Batalkan penerimaan',
}
export const consentText =
  'Saya orang tua atau wali yang berwenang. Saya menyetujui penggunaan data calon murid, data wali termasuk email, dan berkas oleh panitia sekolah untuk pendaftaran, verifikasi, seleksi, daftar ulang, dan pemulihan PIN. Saya menyatakan informasi yang diberikan benar.'
export const maxFileBytes = 4 * 1024 * 1024
export const fileAccept = 'application/pdf,image/jpeg,image/png,image/webp'
export function neededDocuments(details: Details) {
  return requirementsFor(details.period, details.application.track).filter((req) => {
    const doc = details.documents.find((d) => d.kind === req.key)
    return !doc || doc.status === 'invalid'
  })
}
export function canEdit(details: Details, today = dateToday()) {
  const { period: p, application: a } = details
  return (
    (a.status === 'draft' && availability(p, today) === 'open') ||
    (a.status === 'revision' && today <= p.correct_until)
  )
}

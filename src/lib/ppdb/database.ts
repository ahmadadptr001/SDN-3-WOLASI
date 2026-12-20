import 'server-only'
import { getSupabase } from '@/lib/supabase'
import { type Database, reply } from '@/lib/dashboard/auth'
import { InputError } from '@/lib/dashboard/validation'
import { dateToday } from '@/lib/dashboard/catalog'
import {
  periodFields,
  type Period,
  type Details,
  type Application,
  type ListItem,
  type HistoryItem,
  type Recovery,
} from './model'

export const applicationFields =
  'id,code,period_id,track,child_name,birth_place,birth_date,gender,address,guardian_name,relationship,phone,email,status,revision,created_at,submitted_at,updated_at,consented_at'
const publicFiles = 'id,kind,mime,size_bytes,status,note,updated_at'
export const conflict = () =>
  new InputError('Data berubah di perangkat lain. Muat ulang sebelum melanjutkan.', 409)
export const missing = () => new InputError('Pengajuan tidak ditemukan.', 404)
export const expired = () => new InputError('Sesi berakhir. Masukkan kembali nomor pendaftaran dan PIN.', 401)
export const unavailable = () =>
  new InputError('Layanan penerimaan belum tersedia. Silakan coba lagi atau hubungi sekolah.', 503)
export function serverDb() {
  const db = getSupabase('server')
  if (!db) throw unavailable()
  return db
}
const problems: Record<string, string> = {
  closed: 'Masa pendaftaran atau perbaikan sudah berakhir. Hubungi panitia sekolah.',
  invalid: 'Data atau jalur tidak sesuai dengan periode ini.',
  locked_period: 'Tahun, jalur, dan syarat berkas tidak dapat diubah setelah ada pengajuan.',
  locked_file: 'Berkas ini sudah sesuai dan tidak perlu diganti.',
  capacity: 'Daya tampung tidak mencukupi. Periksa jumlah murid yang diterima dan sudah daftar ulang.',
  incomplete: 'Lengkapi berkas wajib dan ganti berkas yang diminta panitia.',
  unverified: 'Periksa dan setujui semua berkas sebelum menyelesaikan verifikasi.',
  state: 'Tindakan tidak sesuai dengan status saat ini. Muat ulang halaman.',
  note: 'Tuliskan alasan yang jelas, minimal lima karakter.',
  deadline: 'Batas perbaikan terlewati. Perbarui jadwal perbaikan terlebih dahulu.',
  enrollment:
    'Pastikan hasil sudah diumumkan, jadwal daftar ulang masih berlaku dan berkas asli sudah diperiksa.',
}
export function dbIssue(
  error: { code: string; message: string } | null,
  duplicate = 'Data yang sama sudah ada.',
) {
  if (!error) return
  if (error.code === '23505') throw new InputError(duplicate, 409)
  if (error.code === '23514' || error.code === '22007')
    throw new InputError('Periksa kembali nilai isian dan urutan tanggal.')
  if (error.code === 'P0001') {
    if (error.message === 'conflict') throw conflict()
    if (error.message === 'denied') throw new InputError('Akses tidak tersedia. Silakan masuk kembali.', 403)
    if (Object.hasOwn(problems, error.message)) throw new InputError(problems[error.message], 409)
  }
  throw unavailable()
}
export function admissionFailure(error: unknown) {
  const safe = error instanceof InputError ? error : unavailable()
  return reply(safe.status, safe.message)
}
export async function activePeriod() {
  try {
    const db = serverDb()
    const { data, error } = await db
      .from('wolasi_ppdb_periods')
      .select(periodFields)
      .eq('enabled', true)
      .maybeSingle()
    if (error) throw unavailable()
    return { period: data ? ({ ...data, instructions: '' } as Period) : null, online: true }
  } catch {
    return { period: null, online: false }
  }
}
export async function periodById(db: Database, id: string) {
  const { data, error } = await db.from('wolasi_ppdb_periods').select(periodFields).eq('id', id).maybeSingle()
  dbIssue(error)
  if (!data) throw new InputError('Periode pendaftaran tidak tersedia.', 404)
  return data as Period
}
export async function admissionDetails(db: Database, id: string, staff = false): Promise<Details> {
  const res = await db.from('wolasi_applications').select(applicationFields).eq('id', id).maybeSingle()
  dbIssue(res.error)
  if (!res.data) throw missing()
  const application = res.data as Application
  const events = db
    .from('wolasi_ppdb_events')
    .select('id,action,status,note,created_at' + (staff ? ',wolasi_members(display_name)' : ''))
    .eq('application_id', id)
    .order('id', { ascending: false })
  if (!staff) events.eq('visible', true)
  const [period, docs, log] = await Promise.all([
    periodById(db, application.period_id),
    db.from('wolasi_ppdb_files').select(publicFiles).eq('application_id', id),
    events,
  ])
  dbIssue(docs.error)
  dbIssue(log.error)
  const embargo = !staff && period.announce_on && dateToday() < period.announce_on
  const decision = (name: string) => ['accepted', 'reserve', 'rejected', 'enrolled'].includes(name)
  if (embargo && decision(application.status)) application.status = 'verified'
  if (!staff && !['accepted', 'enrolled'].includes(application.status)) period.instructions = ''
  const records = (log.data || []) as unknown as (HistoryItem & {
    wolasi_members?: { display_name: string }
  })[]
  const history = records
    .filter((r) => !(embargo && decision(r.status)))
    .map(({ wolasi_members, ...item }) => (staff ? { ...item, actor: wolasi_members?.display_name } : item))
  const documents = (docs.data as Details['documents']).map((doc) =>
    !staff && application.status === 'submitted' ? { ...doc, status: 'pending' as const, note: '' } : doc,
  )
  return { application, period, documents, history }
}
export async function adminAdmissions(db: Database) {
  const [periods, pinRequests] = await Promise.all([
    db.from('wolasi_ppdb_periods').select(periodFields).order('opens_on', { ascending: false }),
    db
      .from('wolasi_ppdb_recoveries')
      .select(
        'id,application_id,created_at,state,expires_at,wolasi_applications!inner(period_id,code,guardian_name,email)',
      )
      .gt('expires_at', new Date().toISOString())
      .order('created_at'),
  ])
  dbIssue(periods.error)
  dbIssue(pinRequests.error)
  const recoveries = (pinRequests.data ?? []).map(({ wolasi_applications, ...row }) => ({
    ...row,
    ...wolasi_applications,
  })) as unknown as Recovery[]
  const items: ListItem[] = []
  const size = 500
  for (let start = 0; ; start += size) {
    const { data, error } = await db
      .from('wolasi_applications')
      .select('id,code,child_name,period_id,track,status,created_at,submitted_at,updated_at')
      .order('updated_at', { ascending: false })
      .order('id')
      .range(start, start + size - 1)
    dbIssue(error)
    items.push(...((data || []) as ListItem[]))
    if ((data?.length ?? 0) < size) break
  }
  return { periods: periods.data as Period[], items, recoveries }
}
export async function changeApplication(
  db: Database,
  ref: { id: string; revision: number; action: string },
  access: { actor: string } | { session: string },
  payload: Record<string, unknown> = {},
) {
  const { data, error } = await db.rpc('wolasi_ppdb_change', {
    p_id: ref.id,
    p_revision: ref.revision,
    p_action: ref.action,
    p_actor: 'actor' in access ? access.actor : null,
    p_session: 'session' in access ? access.session : null,
    p_data: payload,
  })
  dbIssue(error, 'Pengajuan serupa sudah tercatat. Hubungi panitia jika memerlukan bantuan.')
  if (typeof data !== 'number') throw unavailable()
  return data
}

export async function admissionSummary(db: Database) {
  const [pending, period, pinRequests] = await Promise.all([
    db.from('wolasi_applications').select('id', { count: 'exact', head: true }).eq('status', 'submitted'),
    db.from('wolasi_ppdb_periods').select('id').eq('enabled', true).maybeSingle(),
    db
      .from('wolasi_ppdb_recoveries')
      .select('id', { count: 'exact', head: true })
      .eq('state', 'pending')
      .gt('expires_at', new Date().toISOString()),
  ])
  return { pending: pending.count ?? 0, recoveries: pinRequests.count ?? 0, active: Boolean(period.data) }
}

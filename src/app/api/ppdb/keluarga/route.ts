import { reply } from '@/lib/dashboard/auth'
import { InputError } from '@/lib/dashboard/validation'
import { familyActions, issueText } from '@/lib/ppdb/validation'
import { forgotPin, recoverPin, verifyRecoveryCode } from '@/lib/ppdb/recovery'
import { availability } from '@/lib/ppdb/model'
import {
  serverDb,
  admissionDetails,
  admissionFailure,
  periodById,
  dbIssue,
  changeApplication,
  unavailable,
} from '@/lib/ppdb/database'
import {
  requestGuard,
  throttle,
  visitor,
  familyAccess,
  openSession,
  closeSession,
  pinHash,
  matches,
  newCode,
} from '@/lib/ppdb/access'

export async function POST(request: Request) {
  const blocked = requestGuard(request)
  if (blocked) return blocked
  try {
    const input = familyActions.safeParse(await request.json().catch(() => null))
    if (!input.success) return reply(400, issueText(input.error))
    const data = input.data
    if (data.action === 'forgot') return await forgotPin(request, data.code, data.email)
    const db = serverDb()
    if (data.action === 'verify_code') return await verifyRecoveryCode(db, request, data.code)
    if (data.action === 'recover') return await recoverPin(db, request, data.token, data.pin)
    if (data.action === 'logout') {
      if (data.id) await familyAccess(db, data.id)
      await closeSession(db, request)
      return reply(200, 'Anda sudah keluar.')
    }
    if (data.action === 'create') {
      const p = await periodById(db, data.period)
      if (availability(p) !== 'open') return reply(409, 'Pendaftaran belum dibuka atau sudah ditutup.')
      if (data.periodRevision !== p.revision || !p.tracks.includes(data.track))
        return reply(409, 'Syarat atau jadwal berubah. Muat ulang formulir dan periksa kembali.')
      await throttle(db, 'draft:' + visitor(request), 30)
      await throttle(db, 'guardian:' + data.family.phone, 6)
      const code = newCode(p.year)
      const hash = await pinHash(data.pin)
      const entry = await db
        .from('wolasi_applications')
        .insert({
          ...data.family,
          period_id: p.id,
          period_revision: p.revision,
          track: data.track,
          code,
          pin_hash: hash,
        })
        .select('id')
        .single()
      dbIssue(entry.error, 'Pengajuan serupa sudah ada. Gunakan Cek status atau hubungi panitia sekolah.')
      if (!entry.data) throw unavailable()
      // Nomor tetap sampai ke keluarga jika koneksi terputus saat membuka sesi.
      try {
        await openSession(db, entry.data.id, hash, request)
        const details = await admissionDetails(db, entry.data.id)
        return reply(201, 'Draf tersimpan. Simpan nomor pendaftaran Anda.', { details, code })
      } catch {
        return reply(201, 'Draf tersimpan. Masuk dengan nomor ini dan PIN untuk melanjutkan.', { code })
      }
    }
    if (data.action === 'login') {
      await throttle(db, 'access:' + visitor(request), 70)
      await throttle(db, 'code:' + data.code, 10)
      const result = await db
        .from('wolasi_applications')
        .select('id,pin_hash')
        .eq('code', data.code)
        .maybeSingle()
      dbIssue(result.error)
      const valid = await matches(data.pin, result.data?.pin_hash)
      if (!valid || !result.data) throw new InputError('Nomor pendaftaran atau PIN tidak cocok.', 401)
      await openSession(db, result.data.id, result.data.pin_hash, request)
      return reply(200, 'Status pendaftaran dimuat.', { details: await admissionDetails(db, result.data.id) })
    }
    const access = await familyAccess(db, data.id)
    if (data.action === 'session')
      return reply(200, 'Status pendaftaran dimuat.', { details: await admissionDetails(db, access.id) })
    if (data.action === 'withdraw' || data.action === 'pin') {
      if (data.action === 'pin' && data.pin === data.previous)
        return reply(400, 'Pilih PIN baru yang berbeda dari PIN lama.')
      await throttle(db, 'confirm:' + access.id, 8)
      const result = await db.from('wolasi_applications').select('pin_hash').eq('id', access.id).single()
      dbIssue(result.error)
      if (!(await matches(data.action === 'pin' ? data.previous : data.pin, result.data?.pin_hash)))
        return reply(400, 'PIN tidak sesuai.')
    }
    const payload =
      data.action === 'family'
        ? data.family
        : data.action === 'pin'
          ? { pin_hash: await pinHash(data.pin) }
          : {}
    await changeApplication(db, data, access, payload)
    if (data.action === 'pin') {
      await closeSession(db, request)
      return reply(200, 'PIN berhasil diganti. Masuk kembali dengan PIN baru.')
    }
    const message =
      data.action === 'submit'
        ? 'Pendaftaran berhasil dikirim.'
        : data.action === 'withdraw'
          ? 'Pengajuan telah ditarik.'
          : 'Data diperbarui.'
    return reply(200, message, { details: await admissionDetails(db, access.id) })
  } catch (error) {
    return admissionFailure(error)
  }
}

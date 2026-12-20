import { revalidatePath } from 'next/cache'
import { record, reply } from '@/lib/dashboard/auth'
import { requestGuard, committee } from '@/lib/ppdb/access'
import { admissionFailure, changeApplication, dbIssue, conflict, admissionDetails } from '@/lib/ppdb/database'
import { issueText, staffActions } from '@/lib/ppdb/validation'
import { decideRecovery } from '@/lib/ppdb/recovery'
import { clearDocuments } from '@/lib/ppdb/storage'
import { periodTitle } from '@/lib/ppdb/model'

export async function POST(request: Request) {
  const blocked = requestGuard(request)
  if (blocked) return blocked
  try {
    const viewer = await committee()
    const { db, member } = viewer
    const parsed = staffActions.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return reply(400, issueText(parsed.error))
    const input = parsed.data
    if (input.action === 'delete_period') {
      // The restrictive foreign key also protects drafts submitted during confirmation.
      const result = await db
        .from('wolasi_ppdb_periods')
        .delete()
        .eq('id', input.id)
        .eq('revision', input.revision)
        .select('name,year')
        .maybeSingle()
      if (result.error?.code === '23001' || result.error?.code === '23503')
        return reply(
          409,
          'Periode sudah memiliki data pendaftar. Nonaktifkan untuk menutup pendaftaran baru.',
        )
      dbIssue(result.error)
      if (!result.data) throw conflict()
      const label = periodTitle(result.data)
      await record(viewer, 'ppdb', 'Menghapus', 'periode ' + label)
      revalidatePath('/ppdb', 'layout')
      revalidatePath('/dashboard/ppdb', 'layout')
      return reply(200, 'Periode ' + label + ' telah dihapus.')
    }
    if (input.action === 'enable' || input.action === 'period') {
      const values = input.action === 'period' ? input.period : { enabled: input.enabled }
      if (Boolean(input.id) !== Boolean(input.revision))
        return reply(400, 'Periksa versi periode pendaftaran.')
      const table = db.from('wolasi_ppdb_periods')
      const change = input.id
        ? table.update(values).eq('id', input.id).eq('revision', input.revision!)
        : table.insert(values)
      const result = await change.select('id,revision').maybeSingle()
      dbIssue(
        result.error,
        result.error?.message.includes('wolasi_ppdb_active')
          ? 'Nonaktifkan periode yang sedang berjalan sebelum mengaktifkan periode lain.'
          : 'Nama periode ini sudah dipakai pada tahun yang sama.',
      )
      if (!result.data) throw conflict()
      await record(viewer, 'ppdb', input.id ? 'Memperbarui' : 'Menambahkan', 'periode penerimaan murid')
      revalidatePath('/ppdb', 'layout')
      return reply(
        200,
        input.action === 'enable'
          ? input.enabled
            ? 'Periode diaktifkan sesuai jadwal.'
            : 'Pendaftaran baru dinonaktifkan.'
          : 'Periode penerimaan tersimpan.',
        result.data,
      )
    }
    if (['reopen', 'purge'].includes(input.action) && member.role !== 'admin')
      return reply(403, 'Tindakan ini memerlukan akses admin.')
    if (input.action === 'approve_recovery' || input.action === 'deny_recovery')
      return await decideRecovery(db, request, input.id, member.id, input.action === 'approve_recovery')
    const access = { actor: member.id }
    if (input.action === 'link_email') {
      await changeApplication(db, input, access, { email: input.email })
      return reply(200, 'Email wali telah tersimpan.', {
        details: await admissionDetails(db, input.id, true),
      })
    }
    if (input.action === 'purge') {
      await changeApplication(db, input, access)
      const removed = await clearDocuments(db)
      await record(viewer, 'ppdb', 'Menghapus', 'arsip pendaftaran')
      return reply(
        200,
        removed
          ? 'Arsip dan berkas telah dihapus.'
          : 'Arsip telah dihapus. Pembersihan berkas tersisa perlu dicoba kembali.',
      )
    }
    if (!('note' in input)) return reply(400, 'Periksa tindakan yang dipilih.')
    const data =
      input.action === 'review'
        ? { file: input.file, status: input.status, note: input.note }
        : { note: input.note, originals: input.action === 'enroll' && input.confirmed }
    await changeApplication(db, input, access, data)
    return reply(
      200,
      input.action === 'review' ? 'Hasil pemeriksaan berkas tersimpan.' : 'Status pendaftaran diperbarui.',
      { details: await admissionDetails(db, input.id, true) },
    )
  } catch (error) {
    return admissionFailure(error)
  }
}

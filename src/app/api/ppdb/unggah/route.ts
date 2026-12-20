import { reply } from '@/lib/dashboard/auth'
import { requestGuard, familyAccess, throttle } from '@/lib/ppdb/access'
import { fileRequest } from '@/lib/ppdb/validation'
import { canEdit, requirementsFor } from '@/lib/ppdb/model'
import {
  serverDb,
  admissionDetails,
  changeApplication,
  admissionFailure,
  conflict,
} from '@/lib/ppdb/database'
import { storeDocument, abandonDocument, clearDocuments } from '@/lib/ppdb/storage'

export async function POST(request: Request) {
  const blocked = requestGuard(request, true)
  if (blocked) return blocked
  try {
    const db = serverDb()
    const access = await familyAccess(db)
    const form = await request.formData().catch(() => null)
    const file = form?.get('file')
    const data = fileRequest.safeParse({
      id: form?.get('id'),
      revision: form?.get('revision'),
      kind: form?.get('kind'),
    })
    if (!data.success || !(file instanceof File) || form?.getAll('file').length !== 1)
      return reply(400, 'Pilih satu dokumen untuk diunggah.')
    const { id, kind, revision } = data.data
    if (id !== access.id) return reply(403, 'Silakan masuk kembali ke pengajuan ini.')
    const details = await admissionDetails(db, id)
    if (details.application.revision !== revision) throw conflict()
    const required = requirementsFor(details.period, details.application.track)
    if (!canEdit(details) || !required.some((r) => r.key === kind))
      return reply(409, 'Dokumen ini tidak dapat diubah sekarang.')
    const previous = details.documents.find((item) => item.kind === kind)
    if (previous?.status === 'valid' && details.application.status === 'revision')
      return reply(409, 'Dokumen ini sudah sesuai.')
    await throttle(db, 'upload:' + id, 50)
    const asset = await storeDocument(db, file, id)
    try {
      await changeApplication(db, { id, revision, action: 'upload' }, access, { kind, ...asset })
    } catch (error) {
      await abandonDocument(db, asset.object_path).catch(() => undefined)
      await clearDocuments(db)
      throw error
    }
    if (previous) await clearDocuments(db)
    return reply(201, 'Berkas berhasil diunggah.', { details: await admissionDetails(db, id) })
  } catch (error) {
    return admissionFailure(error)
  }
}

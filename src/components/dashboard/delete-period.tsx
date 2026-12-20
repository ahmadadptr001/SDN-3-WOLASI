import { Trash2 } from 'lucide-react'
import { periodTitle, type Period } from '@/lib/ppdb/model'
import { sendAdmission, type ResponseData } from '../ppdb/request'
import { Busy, Confirmation } from './common'

type Props = {
  period: Period
  locked: boolean
  busy: boolean
  deleting: boolean
  setDeleting: (busy: boolean) => void
  onResult: (result: ResponseData) => void
}

export function DeletePeriod({ period, locked, busy, deleting, setDeleting, onResult }: Props) {
  async function remove() {
    if (locked || busy || deleting) return
    setDeleting(true)
    const response = await sendAdmission('panitia', {
      action: 'delete_period',
      id: period.id,
      revision: period.revision,
      confirmed: true,
    })
    setDeleting(false)
    onResult(response)
  }
  return (
    <Confirmation
      className="dash-btn admission-delete"
      trigger={<>{deleting ? <Busy /> : <Trash2 size={16} />} Hapus periode</>}
      title="Hapus periode"
      body={
        'Hapus periode “' +
        periodTitle(period) +
        '” beserta jadwal dan persyaratannya? ' +
        (period.enabled ? 'Pendaftaran baru akan langsung ditutup. ' : '') +
        'Tindakan ini tidak dapat dibatalkan.'
      }
      action="Ya, hapus periode"
      disabled={locked || busy}
      onConfirm={remove}
    />
  )
}

export const periodLocked =
  'Periode yang memiliki data pendaftar tidak dapat dihapus. Draf dan arsip juga dihitung.'

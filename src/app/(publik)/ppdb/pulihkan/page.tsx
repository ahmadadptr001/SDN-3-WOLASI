import Link from '@/components/site-link'
import { ChevronLeft } from 'lucide-react'
import { RecoverPin } from '@/components/ppdb/recovery'

export const metadata = {
  title: 'Pemulihan PIN pendaftaran',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function RecoveryPage() {
  return (
    <div className="wrap spmb-workspace">
      <Link className="spmb-back" href="/ppdb/status">
        <ChevronLeft size={16} />
        Cek status pendaftaran
      </Link>
      <h1>Pemulihan PIN</h1>
      <RecoverPin />
    </div>
  )
}

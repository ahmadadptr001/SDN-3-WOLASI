import Link from '@/components/site-link'
import { ChevronLeft } from 'lucide-react'
import { getSite } from '@/lib/supabase'
import { StatusPortal } from '@/components/ppdb/portal'
export const metadata = { title: 'Cek status pendaftaran', robots: { index: false, follow: false } }
export default async function StatusPage() {
  const { school } = await getSite()
  return (
    <div className="wrap spmb-workspace">
      <Link className="spmb-back" href="/ppdb">
        <ChevronLeft size={16} />
        Penerimaan murid baru
      </Link>
      <h1>Status pendaftaran</h1>
      <StatusPortal school={school.name} phone={school.phone} />
    </div>
  )
}

import { publicMetadata } from '@/lib/metadata'
import Link from '@/components/site-link'
import { CalendarClock, FileSearch, ChevronLeft } from 'lucide-react'
import { getSite } from '@/lib/supabase'
import { activePeriod } from '@/lib/ppdb/database'
import { availability, availabilityLabels, periodTitle } from '@/lib/ppdb/model'
import { dateText } from '@/lib/format'
import { Registration } from '@/components/ppdb/registration'
import { Requirements } from '@/components/ppdb/requirements'

export const dynamic = 'force-dynamic'
export function generateMetadata() {
  return publicMetadata('/ppdb/daftar')
}

export default async function RegisterPage() {
  const [{ period, online }, { school }] = await Promise.all([activePeriod(), getSite()])
  const state = availability(period)
  return (
    <div className="wrap spmb-workspace">
      <Link className="spmb-back" href="/ppdb">
        <ChevronLeft size={16} />
        Penerimaan murid baru
      </Link>
      <h1>Daftar online</h1>
      {period && state === 'open' ? (
        <Registration period={period} school={school.name} />
      ) : (
        <div className="spmb-closed">
          <section className="spmb-surface">
            <CalendarClock size={32} />
            <h2>
              {online
                ? state === 'inactive'
                  ? 'Pendaftaran belum dibuka'
                  : availabilityLabels[state]
                : 'Jadwal belum bisa dimuat'}
            </h2>
            {period && <strong>{periodTitle(period)}</strong>}
            <p>
              {!online
                ? 'Coba lagi beberapa saat atau hubungi panitia.'
                : state === 'scheduled' && period
                  ? 'Formulir tersedia mulai ' + dateText(period.opens_on) + '.'
                  : state === 'closed'
                    ? 'Periode ini sudah selesai. Anda masih bisa memeriksa hasil pengajuan.'
                    : 'Formulir akan tersedia setelah sekolah mengaktifkan periode pendaftaran. Sambil menunggu, siapkan dokumen sesuai jalur yang dituju.'}
            </p>
            <div className="spmb-actions">
              <Link className="btn primary" href="/ppdb/status">
                <FileSearch size={17} />
                Cek status
              </Link>
              <Link className="more" href="/ppdb/status#lupa-pin">
                Lupa PIN?
              </Link>
              <Link className="more" href="/kontak?topik=ppdb#pesan">
                Tanya panitia
              </Link>
            </div>
          </section>
          <Requirements period={period} />
        </div>
      )}
    </div>
  )
}

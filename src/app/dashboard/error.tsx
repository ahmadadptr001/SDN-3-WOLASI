'use client'
import Link from '@/components/site-link'
export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <main className="wrap empty-page">
      <h1>Dashboard belum bisa dimuat</h1>
      <p>Periksa koneksi lalu muat ulang data sekolah.</p>
      <div>
        <button className="btn primary" onClick={reset}>
          Coba lagi
        </button>
        <Link className="more" href="/dashboard">
          Kembali ke dashboard
        </Link>
      </div>
    </main>
  )
}

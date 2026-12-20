'use client'
import Link from '@/components/site-link'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="wrap empty-page">
      <h1>Halaman belum dapat dimuat</h1>
      <p>Silakan periksa koneksi dan coba lagi.</p>
      <div>
        <button className="btn primary" onClick={reset}>
          Coba Lagi
        </button>
        <Link href="/" className="more">
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  )
}

import PublicLayout from './(publik)/layout'
import { Eyebrow, More } from '@/components/shared'

export default function NotFound() {
  return (
    <PublicLayout>
      <div className="wrap empty-page">
        <Eyebrow>404</Eyebrow>
        <h1>Halaman tidak ditemukan</h1>
        <p>Alamat mungkin berubah. Cari informasi yang Anda perlukan atau kembali ke beranda.</p>
        <div>
          <More href="/">Kembali ke Beranda</More>
          <More href="/cari" plain>
            Cari di situs
          </More>
        </div>
      </div>
    </PublicLayout>
  )
}

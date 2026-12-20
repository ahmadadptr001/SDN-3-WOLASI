import { ChevronRight } from 'lucide-react'
import Link from '@/components/site-link'
import { pageTitles, type PageKey } from '@/lib/pages'
import { description, pagePath } from '@/lib/dashboard/catalog'
const details: Record<PageKey, string> = {
  beranda: 'Sapaan, foto utama, profil singkat, dan banner',
  profil: 'Foto dan tautan profil',
  sejarah: 'Pengantar, peristiwa, dan arsip',
  akreditasi: 'Foto pembuka dan petunjuk verifikasi',
  fasilitas: 'Foto pembuka dan pengantar sarana belajar',
  guru: 'Foto, pengantar, dan penjelasan peran',
  galeri: 'Foto pembuka dan pengantar galeri',
  karya: 'Foto pembuka dan pengantar koleksi',
  berita: 'Foto pembuka dan pengantar berita',
  kontak: 'Foto, pengantar, dan catatan kunjungan',
  ppdb: 'Usia, dokumen, daftar persiapan, dan tanya jawab',
  'kebijakan-privasi': 'Penggunaan informasi dan perlindungan data',
  'syarat-ketentuan': 'Penggunaan materi, ilustrasi, dan sumber',
  sumber: 'Alamat rujukan publik dan peraturan',
}
export function PageIndex() {
  return (
    <>
      <div className="dash-head">
        <div>
          <h1>Isi halaman</h1>
          <p>{description.halaman}</p>
        </div>
      </div>
      <div className="dash-page-index">
        {(Object.keys(pageTitles) as PageKey[]).map((key) => (
          <Link
            href={key === 'beranda' ? '/dashboard/beranda' : '/dashboard/halaman/' + key}
            className="dash-panel"
            key={key}
            prefetch={false}
          >
            <div>
              <span>{key === 'sumber' ? 'Tautan eksternal' : pagePath(key)}</span>
              <h2>{pageTitles[key]}</h2>
              <p>{details[key]}</p>
            </div>
            <ChevronRight size={18} />
          </Link>
        ))}
      </div>
    </>
  )
}

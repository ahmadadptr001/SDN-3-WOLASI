import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import Link from '@/components/site-link'
import { getSite } from '@/lib/supabase'
import { More } from '@/components/shared'

export function generateMetadata() {
  return publicMetadata('kebijakan-privasi', 'Kebijakan Privasi')
}
export default async function Privacy() {
  const { school, pages } = await getSite()
  const content = pageContent(pages, 'kebijakan-privasi')
  return (
    <article className="wrap text-page">
      <More href="/" plain>
        Beranda
      </More>
      <h1>Kebijakan Privasi</h1>
      <p>{content.lead}</p>
      {content.sections.map(([title, body], i) => (
        <section key={i}>
          <h2>{title}</h2>
          {body.split(/\n+/).map((p, j) => (
            <p key={j}>{p}</p>
          ))}
        </section>
      ))}
      <section id="cookie">
        <h2>Cookie dan pilihan Anda</h2>
        <p>
          Cookie penting menjaga sesi login pengelola dan akses keluarga ke PPDB. Cookie ini tetap aktif saat
          Anda menolak atau melewati cookie opsional.
        </p>
        <p>
          Jika Anda memilih <strong>Terima semua</strong>, situs dapat mengingat kategori terakhir yang Anda
          pilih di Galeri selama maksimal 30 hari. <strong>Tolak semua</strong> menghapus cookie Galeri dan
          mencegah penyimpanan kategori berikutnya.
        </p>
        <p>
          Peramban mengingat persetujuan atau penolakan Anda di penyimpanan lokal selama 180 hari.
          <strong> Lewati</strong> menonaktifkan cookie opsional dan mengingat pilihan hanya sampai tab
          ditutup. Anda bisa mengubahnya kapan saja melalui Pengaturan cookie di bagian bawah halaman.
        </p>
      </section>
      <section>
        <h2>Percakapan dengan Wola</h2>
        <p>
          Saat dibuka, asisten otomatis memuat jawaban dari informasi publik sekolah. Pertanyaan Anda diproses
          di peramban tanpa dikirim ke sekolah atau layanan percakapan lain. Riwayat hilang saat Anda menutup
          percakapan atau memuat ulang halaman. Jangan masukkan PIN, nomor pendaftaran, atau data pribadi di
          sini.
        </p>
      </section>
      <h2>Pertanyaan, koreksi, dan penghapusan</h2>
      <p>
        Untuk menanyakan atau meminta penghapusan pesan, hubungi{' '}
        <a href={'mailto:' + school.email}>{school.email}</a> dari surel pengirim. Cantumkan waktu dan topik
        pesan agar mudah ditemukan.
      </p>
      <p>
        Baca juga <Link href="/syarat-ketentuan">Syarat dan Ketentuan</Link>.
      </p>
    </article>
  )
}

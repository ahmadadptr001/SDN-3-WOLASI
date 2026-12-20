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

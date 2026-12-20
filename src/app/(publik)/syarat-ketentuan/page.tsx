import { publicMetadata } from '@/lib/metadata'
import Link from '@/components/site-link'
import { More, Reference } from '@/components/shared'
import { pageContent } from '@/lib/pages'
import { getSite } from '@/lib/supabase'

export function generateMetadata() {
  return publicMetadata('syarat-ketentuan', 'Syarat dan Ketentuan')
}
export default async function Terms() {
  const { pages } = await getSite()
  const content = pageContent(pages, 'syarat-ketentuan')
  const sources = pageContent(pages, 'sumber')
  return (
    <article className="wrap text-page">
      <More href="/" plain>
        Beranda
      </More>
      <h1>Syarat dan Ketentuan</h1>
      <p>{content.lead}</p>
      {content.sections.map(([title, body], i) => (
        <section id={i === Math.min(2, content.sections.length - 1) ? 'media' : undefined} key={i}>
          <h2>{title}</h2>
          {body.split(/\n+/).map((p, j) => (
            <p key={j}>{p}</p>
          ))}
        </section>
      ))}
      <div className="references">
        <Reference href={sources.school}>Sekolah Kita</Reference>
        <Reference href={sources.reference}>Referensi Kemendikdasmen</Reference>
      </div>
      <p>
        Baca juga <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>.
      </p>
    </article>
  )
}

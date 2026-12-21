import { publicMetadata } from '@/lib/metadata'
import { notFound } from 'next/navigation'
import Link from '@/components/site-link'
import { ChevronRight } from 'lucide-react'
import { getSite } from '@/lib/supabase'
import { Eyebrow, PageBody, Source, More } from '@/components/shared'
import { PageHead } from '@/components/page-head'

export async function generateStaticParams() {
  const { facilities } = await getSite()
  return facilities.map(({ slug }) => ({ slug }))
}

type Props = { params: Promise<{ slug: string }> }
async function findFacility({ params }: Props) {
  const { slug } = await params
  const { facilities, school } = await getSite()
  const item = facilities.find((i) => i.slug === slug)
  if (!item) notFound()
  return { school, item, others: facilities.filter((i) => i.slug !== slug) }
}
export async function generateMetadata({params}: Props) {
  return publicMetadata(`/fasilitas/${(await params).slug}`)
}
export default async function Facility(props: Props) {
  const { school, item, others } = await findFacility(props)
  return (
    <>
      <PageHead
        variant="ruang"
        title={item.title}
        lead={item.intro}
        image={item.image}
        parent={['Fasilitas', '/fasilitas']}
      />
      <PageBody>
        <section className="two-col">
          <div className="prose">
            <Eyebrow>{item.metric}</Eyebrow>
            <h2>Tentang {item.title.toLowerCase()}</h2>
            {item.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <Source school={school} />
            <More href="/kontak">Tanyakan ke Sekolah</More>
          </div>
          <aside>
            <h2>Fasilitas lain</h2>
            <nav className="link-list" aria-label="Fasilitas lain">
              {others.map((f) => (
                <Link key={f.slug} href={'/fasilitas/' + f.slug}>
                  <strong>{f.title}</strong>
                  <ChevronRight />
                </Link>
              ))}
              <More href="/fasilitas" plain>
                Semua fasilitas
              </More>
            </nav>
          </aside>
        </section>
      </PageBody>
    </>
  )
}

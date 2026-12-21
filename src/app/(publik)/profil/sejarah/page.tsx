import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import { ContactCallout, Eyebrow, PageBody, More, Reference } from '@/components/shared'
import { PageHead } from '@/components/page-head'
import { getSite } from '@/lib/supabase'

export function generateMetadata() {
  return publicMetadata('sejarah', 'Sejarah Sekolah')
}

export default async function History() {
  const { pages } = await getSite()
  const content = pageContent(pages, 'sejarah')
  const sources = pageContent(pages, 'sumber')
  return (
    <>
      <PageHead
        variant="sejarah"
        title="Sejarah"
        accent="Sekolah"
        lead={content.lead}
        image={content.image}
        parent={['Profil', '/profil']}
      />
      <PageBody>
        <section className="two-col">
          <div>
            <Eyebrow>Jejak sekolah</Eyebrow>
            <h2>{content.heading}</h2>
            <ol className="timeline">
              {content.timeline.map(([time, title, body], i) => (
                <li key={i}>
                  <b>{time}</b>
                  <h3>{title}</h3>
                  {body.split(/\n+/).map((text, k) => (
                    <p key={k}>{text}</p>
                  ))}
                </li>
              ))}
            </ol>
          </div>
          <aside className="aside-notes">
            <h2>Arsip rujukan</h2>
            <p>{content.note}</p>
            <Reference href={sources.history}>Perbup No. 10 Tahun 2012</Reference>
            <Reference href={sources.copy}>Salinan di Kemendikdasmen</Reference>
            <Reference href={sources.reference}>Data satuan pendidikan</Reference>
            <More href="/profil" plain>
              Kembali ke profil
            </More>
          </aside>
        </section>
        <ContactCallout
          title="Memerlukan keterangan untuk arsip alumni?"
          body="Tanyakan prosedur pengurusan dokumen lama kepada pihak sekolah."
        />
      </PageBody>
    </>
  )
}

import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import { getSite } from '@/lib/supabase'
import { PageBody } from '@/components/shared'
import { PageHead } from '@/components/page-head'
import { Works } from '@/components/works'
import './works.css'

export function generateMetadata() {
  return publicMetadata('karya', 'Ruang Karya')
}
export default async function WorksPage() {
  const { works, pages } = await getSite()
  const content = pageContent(pages, 'karya')
  return (
    <>
      <PageHead variant="karya" title="Ruang" accent="Karya" image={content.image} lead={content.lead} />
      <PageBody className="work-page">
        <section aria-label="Koleksi karya">
          <Works
            items={works.map(
              ({ image, slug, title, category, creator, creator_type, is_example, excerpt }) => ({
                image,
                slug,
                title,
                category,
                creator,
                creator_type,
                is_example,
                excerpt,
              }),
            )}
          />
        </section>
      </PageBody>
    </>
  )
}

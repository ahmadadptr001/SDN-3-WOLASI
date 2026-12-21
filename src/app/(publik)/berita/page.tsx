import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import { PageBody, ContactCallout } from '@/components/shared'
import { PageHead } from '@/components/page-head'
import { getSite } from '@/lib/supabase'
import { NewsList } from '@/components/news'

export function generateMetadata() {
  return publicMetadata('berita', 'Berita & Pengumuman')
}
export default async function NewsPage() {
  const { posts, pages } = await getSite()
  const content = pageContent(pages, 'berita')
  return (
    <>
      <PageHead
        variant="berita"
        latest={posts[0]}
        title="Berita &"
        accent="Pengumuman"
        image={content.image}
        lead={content.lead}
      />
      <PageBody>
        <section>
          <h2 className="sr-only">Daftar publikasi</h2>
          <NewsList posts={posts} />
        </section>
        <ContactCallout
          title="Perlu konfirmasi informasi?"
          body="Hubungi pihak sekolah untuk memastikan kegiatan dan jadwal terbaru."
        />
      </PageBody>
    </>
  )
}

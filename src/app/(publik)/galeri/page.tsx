import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import { PageBody, PageHead, More } from '@/components/shared'
import { getSite } from '@/lib/supabase'
import { Gallery } from '@/components/media'

export function generateMetadata() {
  return publicMetadata('galeri', 'Galeri Sekolah')
}

export default async function GalleryPage() {
  const { gallery, pages } = await getSite()
  const content = pageContent(pages, 'galeri')
  return (
    <>
      <PageHead title="Galeri" accent="Sekolah" image={content.image} lead={content.lead} />
      <PageBody>
        <section>
          <h2 className="sr-only">Koleksi gambar</h2>
          <Gallery gallery={gallery} />
        </section>
        <More href="/berita" plain>
          Lihat berita sekolah
        </More>
      </PageBody>
    </>
  )
}

import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import Image from '@/components/site-image'
import Link from '@/components/site-link'
import { ChevronRight, DoorOpen, LandPlot } from 'lucide-react'
import { getSite } from '@/lib/supabase'
import { photo } from '@/lib/format'
import { PageBody, Source, ContactCallout } from '@/components/shared'
import { PageHead } from '@/components/page-head'

export function generateMetadata() {
  return publicMetadata('fasilitas', 'Fasilitas Sekolah')
}

export default async function Facilities() {
  const { facilities, school, pages } = await getSite()
  const content = pageContent(pages, 'fasilitas')
  return (
    <>
      <PageHead
        variant="fasilitas"
        title="Fasilitas"
        accent="Sekolah"
        image={content.image}
        lead={content.lead}
      >
        <div className="facility-facts">
          <span>
            <DoorOpen size={20} aria-hidden />
            {school.classrooms} ruang kelas
          </span>
          <span>
            <LandPlot size={20} aria-hidden />
            {school.land_sqm.toLocaleString('id-ID')} m² lahan
          </span>
        </div>
      </PageHead>
      <PageBody>
        <section>
          <div className="row-heading">
            <h2>Sarana belajar</h2>
            <Source school={school} />
          </div>
          <div className="cards">
            {facilities.map((f) => (
              <Link href={'/fasilitas/' + f.slug} className="card" key={f.slug}>
                <div className="card-image">
                  <Image
                    src={photo(f.image)}
                    alt=""
                    fill
                    sizes="(max-width: 600px) 96vw, (max-width: 900px) 48vw, 32vw"
                  />
                </div>
                <small>{f.metric}</small>
                <h3>
                  {f.title} <ChevronRight />
                </h3>
                <p>{f.intro}</p>
              </Link>
            ))}
          </div>
          {!facilities.length && <p>Hubungi sekolah untuk menanyakan sarana yang tersedia.</p>}
        </section>
        <ContactCallout
          title="Rencanakan kunjungan"
          body="Atur waktu dengan pihak sekolah untuk melihat fasilitas secara langsung."
        />
      </PageBody>
    </>
  )
}

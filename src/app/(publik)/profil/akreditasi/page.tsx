import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import { getSite } from '@/lib/supabase'
import { dateText } from '@/lib/format'

import { Eyebrow, More, PageBody, Reference } from '@/components/shared'
import { PageHead } from '@/components/page-head'

export function generateMetadata() {
  return publicMetadata('akreditasi', 'Akreditasi Sekolah')
}

export default async function Accreditation() {
  const { school, accreditations, pages } = await getSite()
  const content = pageContent(pages, 'akreditasi')
  const sources = pageContent(pages, 'sumber')
  return (
    <>
      <PageHead
        variant="akreditasi"
        accreditation={{ rating: school.accreditation, year: school.accreditation_year }}
        title="Akreditasi"
        accent="Sekolah"
        lead={
          school.name +
          ' terakreditasi ' +
          school.accreditation +
          ' berdasarkan penetapan tahun ' +
          school.accreditation_year +
          '.'
        }
        image={content.image}
        parent={['Profil', '/profil']}
      />
      <PageBody>
        <section className="two-col">
          <div>
            <Eyebrow>NPSN {school.npsn}</Eyebrow>
            <h2>Riwayat penetapan</h2>
            <div className="decrees">
              {accreditations.map((a) => (
                <article key={a.year}>
                  <span className="grade-mark" aria-label={'Peringkat ' + a.rating}>
                    {a.rating}
                  </span>
                  <div>
                    <h3>Akreditasi tahun {a.year}</h3>
                    <p>SK {a.decree}</p>
                    {(a.issued_on || a.valid_until || a.score !== null) && (
                      <small>
                        {[
                          a.issued_on && dateText(a.issued_on),
                          a.valid_until && 'Berlaku hingga ' + dateText(a.valid_until),
                          a.score !== null && 'Nilai ' + a.score,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
          <aside className="aside-notes">
            <h2>Periksa data akreditasi</h2>
            <p>{content.note}</p>
            <Reference href={sources.school}>Profil di Sekolah Kita</Reference>
            <Reference href={sources.reference}>Referensi Kemendikdasmen</Reference>
            <More href="/kontak">Hubungi Sekolah</More>
          </aside>
        </section>
      </PageBody>
    </>
  )
}

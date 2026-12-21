import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import Link from '@/components/site-link'
import { ChevronRight } from 'lucide-react'
import { getSite } from '@/lib/supabase'
import { grade, sum } from '@/lib/format'

import { ContactCallout, Eyebrow, PageBody, Source, Reference } from '@/components/shared'
import { PageHead } from '@/components/page-head'

export function generateMetadata() {
  return publicMetadata('profil', 'Profil Sekolah')
}

export default async function Profile() {
  const { school: s, pages } = await getSite()
  const content = pageContent(pages, 'profil')
  const sources = pageContent(pages, 'sumber')
  const facts = [
    ['Nama sekolah', s.name],
    ['NPSN', s.npsn],
    ['Status', s.school_type],
    ['Naungan', s.authority],
    ['Tahun berdiri', String(s.founding_year)],
    ['Akreditasi', s.accreditation + ' (' + s.accreditation_year + ')'],
    ['Alamat', s.address + ', ' + s.region],
    ['Kurikulum', s.curriculum],
    ['Waktu belajar', s.schedule],
    ['Luas lahan', s.land_sqm.toLocaleString('id-ID') + ' m²'],
  ]
  return (
    <>
      <PageHead variant="profil" title="Profil" accent="Sekolah" lead={s.intro} image={content.image} />
      <PageBody>
        <section className="two-col profile-details">
          <div>
            <Eyebrow>{s.name}</Eyebrow>
            <h2>Identitas sekolah</h2>
            <dl className="facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <Reference href={sources.reference}>Referensi Kemendikdasmen</Reference>
          </div>
          <aside>
            <h2>Kenali lebih jauh</h2>
            <nav className="link-list" aria-label="Tentang sekolah">
              {[
                ['/profil/sejarah', 'Sejarah sekolah', content.history],
                ['/profil/akreditasi', 'Akreditasi', 'Peringkat dan nomor keputusan'],
                ['/guru', 'Guru dan tenaga kependidikan', 'Tim yang mendampingi murid'],
                ['/fasilitas', 'Fasilitas', 'Ruang belajar dan lingkungan sekolah'],
                ['/kontak', 'Alamat dan kontak', content.location],
              ].map(([href, title, description]) => (
                <Link key={href} href={href}>
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                  <ChevronRight />
                </Link>
              ))}
            </nav>
          </aside>
        </section>
        <section id="data-murid" className="two-col grades section-rule">
          <div>
            <Eyebrow>Semester {s.semester}</Eyebrow>
            <h2>Data murid per kelas</h2>
            <p>
              Pada semester ini, {sum(s.students)} murid belajar dalam {sum(s.groups)} rombongan belajar di
              enam tingkat kelas.
            </p>
            <Source school={s} />
          </div>
          <table className="grade-table">
            <caption className="sr-only">Jumlah murid dan rombongan belajar per kelas</caption>
            <thead>
              <tr>
                <th>Kelas</th>
                <th>Murid</th>
                <th>Rombel</th>
              </tr>
            </thead>
            <tbody>
              {s.students.map((count, i) => (
                <tr key={grade[i]}>
                  <th scope="row">{grade[i]}</th>
                  <td>{count}</td>
                  <td>{s.groups[i]}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Jumlah</th>
                <td>{sum(s.students)}</td>
                <td>{sum(s.groups)}</td>
              </tr>
            </tfoot>
          </table>
        </section>
        <ContactCallout />
      </PageBody>
    </>
  )
}

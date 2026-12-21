import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import Image from '@/components/site-image'
import { getSite } from '@/lib/supabase'
import { photo } from '@/lib/format'
import { ContactCallout, Eyebrow, More, PageBody, Source } from '@/components/shared'
import { PageHead } from '@/components/page-head'

export function generateMetadata() {
  return publicMetadata('guru', 'Guru & Tenaga Kependidikan')
}
export default async function Teachers() {
  const { school: s, team, pages } = await getSite()
  const content = pageContent(pages, 'guru')
  return (
    <>
      <PageHead
        variant="guru"
        title="Guru & Tenaga"
        accent="Kependidikan"
        image={content.image}
        lead={content.lead}
      >
        <More href={team.length ? '#direktori' : '#peran'} plain>
          {team.length ? 'Lihat direktori' : 'Lihat peran tim'}
        </More>
      </PageHead>
      <PageBody>
        <section>
          <Eyebrow>Semester {s.semester}</Eyebrow>
          <h2>Tim sekolah</h2>
          <dl className="team-numbers">
            {[
              [s.teachers, 'Guru'],
              [s.staff, 'Tenaga kependidikan'],
              [s.graduates, 'Guru berpendidikan S1 atau lebih'],
              [s.certified, 'Guru bersertifikat'],
            ].map(([n, t]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
          <Source school={s} />
        </section>
        {team.length > 0 && (
          <section id="direktori" className="section-rule">
            <h2>Direktori guru dan staf</h2>
            <div className="staff-list">
              {team.map((person, i) => (
                <article key={person.name + i}>
                  {person.image && <Image src={photo(person.image)} width={96} height={96} alt="" />}
                  <div>
                    <h3>{person.name}</h3>
                    <p>{person.role}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
        <section id="peran" className="roles section-rule">
          <h2>Siapa yang perlu dihubungi?</h2>
          <div className="role-grid">
            {content.sections.map(([title, body], i) => (
              <div key={i}>
                <h3>{title}</h3>
                <p>{body}</p>
                {i === content.sections.length - 1 && (
                  <More href="/ppdb" plain>
                    Panduan PPDB
                  </More>
                )}
              </div>
            ))}
          </div>
        </section>
        <ContactCallout
          title="Ingin bertemu guru?"
          body="Hubungi sekolah untuk menyepakati waktu kunjungan sebelum datang."
        />
      </PageBody>
    </>
  )
}

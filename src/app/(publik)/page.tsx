import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import Link from '@/components/site-link'
import Image from '@/components/site-image'
import { library } from '@/data/content.json'
import { ChevronRight, GraduationCap, School, UsersRound, Images, Newspaper } from 'lucide-react'
import { getSite } from '@/lib/supabase'
import { dateText, photo } from '@/lib/format'
import { PrincipalLetter } from '@/components/principal-letter'
import { Hero } from '@/components/feature'
import AccordionGallery from '@/components/react-bits/AccordionGallery'
import { AdmissionBanner, Eyebrow, More, SchoolStats } from '@/components/shared'

const shortcuts = [
  { icon: GraduationCap, href: '/profil', title: 'Profil' },
  { icon: School, href: '/fasilitas', title: 'Fasilitas' },
  { icon: UsersRound, href: '/guru', title: 'Guru' },
  { icon: Images, href: '/galeri', title: 'Galeri' },
  { icon: Newspaper, href: '/berita', title: 'Berita' },
]

export function generateMetadata() {
  return publicMetadata('/')
}

export default async function Home() {
  const { school, posts, facilities, team, pages, gallery } = await getSite()
  const home = pageContent(pages, 'beranda')
  const media = [...gallery, ...library]
  const slides = home.slides.map((image) => {
    const photo = media.find((g) => g.image === image)
    return { image, alt: photo ? (photo.is_illustration ? 'Ilustrasi AI. ' : '') + photo.alt : '' }
  })
  const latest = posts[0]
  const profile = {
    '@context': 'https://schema.org',
    '@type': 'ElementarySchool',
    name: school.name,
    identifier: school.npsn,
    email: school.email,
    telephone: school.phone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: school.address,
      addressLocality: 'Wolasi',
      addressRegion: 'Sulawesi Tenggara',
      addressCountry: 'ID',
    },
    geo: { '@type': 'GeoCoordinates', latitude: school.latitude, longitude: school.longitude },
    foundingDate: String(school.founding_year),
  }
  return (
    <div className="home">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profile).replace(/</g, '\\u003c') }}
      />
      <Hero
        key={home.slides.join(':')}
        interval={home.interval}
        name={school.name}
        greeting={home.greeting}
        lead={home.lead}
        button={home.button}
        slides={slides}
        rating={school.accreditation}
        year={school.accreditation_year}
      />
      <nav aria-label="Pintasan sekolah" className="wrap shortcuts">
        {shortcuts.map(({ icon: Icon, href, title }) => (
          <Link href={href} key={title}>
            <span className="shortcut-symbol">
              <Icon aria-hidden />
            </span>
            <strong>{title}</strong>
          </Link>
        ))}
      </nav>
      <div className="wrap home-sections">
        {school.show_welcome && <PrincipalLetter school={school} team={team} />}
        <section className="brief" id="tentang">
          <div className="brief-text">
            <Eyebrow>Tentang Sekolah</Eyebrow>
            <h2>
              Mengenal <span>{school.name}</span>
            </h2>
            <p>{school.intro}</p>
            <SchoolStats school={school} />
            <span className="stat-period">Semester {school.semester}</span>
            <More href="/profil" plain>
              Lihat profil sekolah
            </More>
          </div>
          <div className="brief-visual">
            <Image
              src={photo(home.image)}
              alt={media.find((g) => g.image === home.image)?.alt || ''}
              fill
              loading="lazy"
              fetchPriority="low"
              sizes="(max-width: 740px) 90vw, 45vw"
            />
          </div>
        </section>
        {facilities.length > 0 && (
          <section className="featured-facilities">
            <div className="facilities-heading">
              <h2>Fasilitas Sekolah</h2>
              <More href="/fasilitas" plain>
                Semua fasilitas
              </More>
            </div>
            <AccordionGallery
              ariaLabel="Jelajahi fasilitas sekolah"
              items={facilities.slice(0, 6).map((f) => ({
                image: photo(f.image),
                label: f.title,
                link: '/fasilitas/' + f.slug,
              }))}
            />
          </section>
        )}
        <div className="home-bottom">
          <section className="home-news">
            {latest && (
              <Link className="news-photo" href={'/berita/' + latest.slug} aria-label={latest.title}>
                <Image
                  alt=""
                  src={photo(latest.image)}
                  fill
                  loading="lazy"
                  fetchPriority="low"
                  sizes="(max-width: 560px) 84vw, (max-width: 1010px) 36vw, 18vw"
                />
              </Link>
            )}
            <div className="news-summary">
              <div className="news-heading">
                <h2>Berita Terbaru</h2>
                <More href="/berita" plain>
                  Lihat Semua
                </More>
              </div>
              {latest ? (
                <article>
                  <time dateTime={latest.date}>{dateText(latest.date)}</time>
                  <div>
                    <h3>
                      <Link href={'/berita/' + latest.slug}>{latest.title}</Link>
                    </h3>
                    <p>{latest.excerpt}</p>
                    <Link className="more" href={'/berita/' + latest.slug}>
                      Baca Selengkapnya <ChevronRight size={15} />
                    </Link>
                  </div>
                </article>
              ) : (
                <p>Belum ada berita yang diterbitkan.</p>
              )}
            </div>
          </section>
          <AdmissionBanner image={home.banner} caption={home.caption} />
        </div>
      </div>
    </div>
  )
}

import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import Link from '@/components/site-link'
import { ChevronRight, Mail, MapPin, Navigation, Phone } from 'lucide-react'
import { getSite, getSupabase } from '@/lib/supabase'
import { SocialLinks } from '@/components/footer'
import { ContactForm, CopyEmail } from '@/components/contact-form'
import { tel } from '@/lib/format'
import { PageBody, Reference } from '@/components/shared'
import { PageHead } from '@/components/page-head'

export function generateMetadata() {
  return publicMetadata('kontak', 'Kontak & Lokasi')
}

export default async function Contact({
  searchParams,
}: {
  searchParams: Promise<{ topik?: string; status?: string }>
}) {
  const { school: s, connected, pages } = await getSite()
  const content = pageContent(pages, 'kontak')
  const sources = pageContent(pages, 'sumber')
  const { topik, status } = await searchParams
  const ppdb = topik === 'ppdb'
  return (
    <>
      <PageHead variant="kontak" title="Hubungi" accent="Sekolah" image={content.image} lead={content.lead}>
        <div className="contact-shortcuts">
          <Link className="btn primary" href="/petunjuk-arah">
            <Navigation size={17} />
            Petunjuk Arah
          </Link>
          {status !== 'diterima' && (
            <a href="#pesan" className="btn secondary">
              Kirim pertanyaan
            </a>
          )}
        </div>
      </PageHead>
      <PageBody>
        <div className="contact-grid">
          <section className="contact-data">
            <h2>Kontak dan lokasi</h2>
            <div>
              <MapPin />
              <div>
                <h3>Alamat</h3>
                <p>
                  {s.address}, {s.region}
                </p>
                <Link href="/petunjuk-arah" className="more">
                  Lihat peta sekolah <ChevronRight size={16} />
                </Link>
              </div>
            </div>
            <div>
              <Phone />
              <div>
                <h3>Telepon</h3>
                <a href={tel(s.phone)}>{s.phone}</a>
              </div>
            </div>
            <div>
              <Mail />
              <div>
                <h3>Surel</h3>
                <a href={'mailto:' + s.email}>{s.email}</a> <CopyEmail email={s.email} />
              </div>
            </div>
            <p>{content.visit}</p>
            <SocialLinks links={content.social} />
            <Reference href={sources.school}>Kontak di Sekolah Kita</Reference>
          </section>
          {status === 'diterima' ? (
            <section id="pesan" className="success">
              <h2>Pesan telah diterima</h2>
              <p>Terima kasih sudah menghubungi sekolah.</p>
              <a className="more" href="/kontak">
                Kembali ke kontak
              </a>
            </section>
          ) : (
            <ContactForm
              key={String(ppdb)}
              email={s.email}
              schoolName={s.name}
              ppdb={ppdb}
              online={connected && Boolean(getSupabase('server'))}
            />
          )}
        </div>
      </PageBody>
    </>
  )
}

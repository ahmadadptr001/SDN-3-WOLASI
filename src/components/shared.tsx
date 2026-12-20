import type { ReactNode } from 'react'
import Image from '@/components/site-image'
import Link from '@/components/site-link'
import { ExternalLink, ChevronRight } from 'lucide-react'
import { AccreditationSeal } from './accreditation'
import { sum, photo } from '@/lib/format'
import type { School } from '@/lib/schema'
import { pageContent } from '@/lib/pages'
import { getSite } from '@/lib/supabase'

export function Eyebrow({ children }: { children: ReactNode }) {
  return <div className="eyebrow">{children}</div>
}
export function More({
  href,
  children,
  plain = false,
}: {
  href: string
  children: ReactNode
  plain?: boolean
}) {
  return (
    <Link className={plain ? 'more' : 'btn primary'} href={href}>
      {children}
      <ChevronRight size={16} />
    </Link>
  )
}
export function Reference({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="reference" href={href} target="_blank" rel="noreferrer">
      {children} <ExternalLink size={15} />
    </a>
  )
}
export async function Source({ school }: { school: School }) {
  const sources = pageContent((await getSite()).pages, 'sumber')
  return (
    <div className="source">
      <Reference href={sources.school}>Sekolah Kita · Kemendikdasmen</Reference>
      <span>{school.semester}</span>
    </div>
  )
}
export function SchoolStats({ school }: { school: School }) {
  const rows = [
    { n: sum(school.students), label: 'Murid', href: '/profil#data-murid' },
    { n: school.teachers, label: 'Guru', href: '/guru' },
    { n: school.classrooms, label: 'Ruang Kelas', href: '/fasilitas' },
  ]
  return (
    <div className="school-stats" aria-label={'Data sekolah semester ' + school.semester}>
      {rows.map(({ n, label, href }) => (
        <Link href={href} key={label}>
          <span>
            <strong>{n}</strong>
            {label}
          </span>
        </Link>
      ))}
    </div>
  )
}
export function AdmissionBanner({ image, caption }: { image: string; caption: string }) {
  return (
    <div className="admission-banner">
      <Image
        src={photo(image)}
        fill
        loading="lazy"
        fetchPriority="low"
        sizes="(max-width: 1010px) 90vw, 36vw"
        alt=""
      />
      <div>
        <h2>
          Penerimaan
          <br />
          Murid Baru
        </h2>
        <p>{caption}</p>
        <More href="/ppdb">Info PPDB</More>
      </div>
    </div>
  )
}

export function PageHead({
  title,
  accent,
  lead,
  image,
  parent,
  children,
  accreditation,
}: {
  title: string
  accent?: string
  lead: string
  image: string
  parent?: [string, string]
  children?: ReactNode
  accreditation?: { rating: string; year: number }
}) {
  return (
    <section className={'page-head page-head-' + image}>
      <div className="wrap page-banner">
        <div className="page-image">
          <Image preload src={photo(image)} alt="" fill quality={85} sizes="(max-width:740px) 100vw, 58vw" />
        </div>
        {accreditation && <AccreditationSeal {...accreditation} linked={false} />}
        <div className="page-intro">
          <nav className="breadcrumb" aria-label="Jejak halaman">
            <Link href="/">Beranda</Link>
            <ChevronRight />
            {parent && (
              <>
                <Link href={parent[1]}>{parent[0]}</Link>
                <ChevronRight />
              </>
            )}
            <span aria-current="page">
              {title} {accent}
            </span>
          </nav>
          <h1>
            {title}
            {accent && (
              <>
                {' '}
                <span>{accent}</span>
              </>
            )}
          </h1>
          <p>{lead}</p>
          {children}
        </div>
      </div>
    </section>
  )
}
export function PageBody({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={'wrap page-body ' + className}>{children}</div>
}
export function ContactCallout({
  title = 'Ada yang ingin ditanyakan?',
  body = 'Hubungi sekolah untuk mendapatkan informasi lebih lanjut.',
  topic = false,
}: {
  title?: string
  body?: string
  topic?: boolean
}) {
  return (
    <aside className="contact-callout">
      <div>
        <h2>{title}</h2>
        <p>{body}</p>
      </div>
      <More href={topic ? '/kontak?topik=ppdb#pesan' : '/kontak'}>Hubungi Sekolah</More>
    </aside>
  )
}

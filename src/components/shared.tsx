import type { ReactNode } from 'react'
import Image from '@/components/site-image'
import Link from '@/components/site-link'
import { ExternalLink, ChevronRight } from 'lucide-react'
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

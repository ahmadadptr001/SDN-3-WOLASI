import { publicMetadata } from '@/lib/metadata'
import { ViewTransition } from 'react'
import { notFound } from 'next/navigation'
import Link from '@/components/site-link'
import Image from '@/components/site-image'
import { ChevronLeft, ChevronRight, FileDown, ExternalLink } from 'lucide-react'
import { getSite } from '@/lib/supabase'
import { dateText, photo } from '@/lib/format'
import '../works.css'

export async function generateStaticParams() {
  return (await getSite()).works.map(({ slug }) => ({ slug }))
}
type Props = { params: Promise<{ slug: string }> }
async function current(props: Props) {
  const { slug } = await props.params
  const { works, gallery } = await getSite()
  const index = works.findIndex((w) => w.slug === slug)
  if (index < 0) notFound()
  const w = works[index]
  return {
    w,
    next: works.length > 1 ? works[(index + 1) % works.length] : undefined,
    alt: gallery.find((p) => p.image === w.image)?.alt || w.title,
  }
}
export async function generateMetadata({params}: Props) {
  return publicMetadata(`/karya/${(await params).slug}`)
}
export default async function WorkPage(props: Props) {
  const { w, next, alt } = await current(props)
  return (
    <article className="wrap work-view">
      <Link href="/karya" className="more">
        <ChevronLeft size={17} /> Ruang Karya
      </Link>
      <div className="work-split">
        <ViewTransition name={'karya-' + w.slug} share="feature-photo" default="none">
          <figure>
            <Image
              width={1440}
              height={960}
              sizes="(max-width:890px) 92vw, 44vw"
              quality={85}
              preload
              src={photo(w.image)}
              alt={alt}
            />
          </figure>
        </ViewTransition>
        <div className="work-copy">
          <div className="work-label">
            {w.category}
            {w.date && <time dateTime={w.date}>{dateText(w.date)}</time>}
          </div>
          <h1>{w.title}</h1>
          <div className="work-author">{w.creator}</div>
          {w.is_example && (
            <p className="work-notice">
              Materi contoh untuk pratinjau. Nama pembuat dan karya ini bersifat ilustratif.
            </p>
          )}
          <p className="work-lead">{w.excerpt}</p>
          {w.body.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          {(w.attachment || w.url) && (
            <div className="work-links">
              {w.attachment && (
                <a className="btn primary" href={'/media/' + w.attachment} download>
                  <FileDown size={18} />
                  Unduh PDF
                </a>
              )}
              {w.url && (
                <a className="btn secondary" target="_blank" rel="noreferrer" href={w.url}>
                  Buka tautan karya <ExternalLink size={16} />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
      {next && (
        <Link className="work-related" href={'/karya/' + next.slug}>
          <Image src={photo(next.image)} alt="" width={94} height={70} />
          <div>
            <span>Karya berikutnya</span>
            <strong>{next.title}</strong>
          </div>
          <ChevronRight />
        </Link>
      )}
    </article>
  )
}

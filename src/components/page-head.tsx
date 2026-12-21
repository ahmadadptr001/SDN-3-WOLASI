import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import Image from './site-image'
import Link from './site-link'
import { AccreditationSeal } from './accreditation'
import { LocationArt, PaperPlane, SunRays, Underline } from './page-art'
import { dateText, photo } from '@/lib/format'
import type { Article, Photo } from '@/lib/schema'
import '@/app/(publik)/page-head.css'

type HeadProps = {
  title: string
  accent?: string
  lead: string
  image: string
  parent?: [string, string]
  children?: ReactNode
} & (
  | { variant: 'profil' | 'sejarah' | 'fasilitas' | 'ruang' | 'guru' | 'karya' | 'kontak' | 'ppdb' }
  | { variant: 'akreditasi'; accreditation: { rating: string; year: number } }
  | { variant: 'galeri'; gallery: Photo[] }
  | { variant: 'berita'; latest?: Article }
)

const sizes = {
  profil: '(max-width: 1460px) 90vw, 1280px',
  sejarah: '(max-width: 740px) 84vw, 39vw',
  akreditasi: '(max-width: 740px) 100vw, 50vw',
  fasilitas: '(max-width: 740px) 86vw, 48vw',
  ruang: '(max-width: 740px) 90vw, 46vw',
  guru: '(max-width: 740px) 90vw, 42vw',
  karya: '(max-width: 740px) 100vw, 56vw',
  kontak: '(max-width: 740px) 45vw, 22vw',
  berita: '(max-width: 740px) 90vw, 32vw',
  ppdb: '(max-width: 740px) 100vw, 50vw',
}

function Album({ cover, gallery }: { cover: string; gallery: Photo[] }) {
  // Ambil dari akhir koleksi agar sampul tidak mengulang baris pertama galeri.
  const others = [...new Set(gallery.map((item) => item.image))].filter((id) => id !== cover)
  const images = [cover, ...others.slice(-3).reverse()]
  return (
    <div className="page-art album-prints" data-count={images.length}>
      {images.map((id, i) => (
        <div className="page-image" key={id}>
          <Image
            src={photo(id)}
            alt=""
            fill
            loading="eager"
            fetchPriority={i ? 'auto' : 'high'}
            sizes={
              images.length === 1
                ? '(max-width: 740px) 86vw, 39vw'
                : '(max-width: 740px) 40vw, (max-width: 1550px) 18vw, 282px'
            }
          />
        </div>
      ))}
    </div>
  )
}

function PageArtwork(props: HeadProps) {
  const { variant, image } = props
  if (props.variant === 'galeri') return <Album cover={image} gallery={props.gallery} />
  return (
    <div className="page-art">
      {variant === 'kontak' && <LocationArt />}
      <div className="page-image">
        <Image preload src={photo(image)} alt="" fill quality={85} sizes={sizes[props.variant]} />
      </div>
      {props.variant === 'akreditasi' && <AccreditationSeal {...props.accreditation} linked={false} />}
      {variant === 'guru' && <SunRays />}
      {variant === 'ppdb' && <PaperPlane />}
    </div>
  )
}

export function PageHead(props: HeadProps) {
  const { title, accent, lead, variant, parent, children } = props
  const latest = props.variant === 'berita' && props.latest
  return (
    <section className={'page-head head-' + variant} data-cover={props.image}>
      <div className="wrap page-banner">
        <div className="page-intro">
          <nav className="breadcrumb" aria-label="Jejak halaman">
            <Link href="/">Beranda</Link>
            <ChevronRight aria-hidden />
            {parent && (
              <>
                <Link href={parent[1]}>{parent[0]}</Link>
                <ChevronRight aria-hidden />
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
                <span>
                  {accent}
                  {variant === 'karya' && <Underline />}
                </span>
              </>
            )}
          </h1>
          <p>{lead}</p>
          {children}
        </div>
        <PageArtwork {...props} />
        {latest && (
          <Link className="latest-headline" href={'/berita/' + latest.slug}>
            <span>Terkini</span>
            <time dateTime={latest.date}>{dateText(latest.date)}</time>
            <strong>{latest.title}</strong>
            <ChevronRight size={19} aria-hidden />
          </Link>
        )}
      </div>
    </section>
  )
}

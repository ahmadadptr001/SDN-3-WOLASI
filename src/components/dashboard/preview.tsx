import Link from '@/components/site-link'
import { ChevronRight, Info } from 'lucide-react'
import Image from './media-sources'
import { paths, type Row, type Section, readable } from '@/lib/dashboard/catalog'
import { photo } from '@/lib/format'
import { welcomeContent } from '@/lib/welcome'
import { useSlideshow } from '../use-slideshow'

function HeroPreview({ slides, seconds }: { slides: string[]; seconds: number }) {
  const { index, ready, section, loaded, failed } = useSlideshow<HTMLDivElement>(slides.length, seconds)
  return (
    <figure className="dash-slideshow" aria-live="off">
      <div ref={section}>
        {slides.map(
          (image, i) =>
            (i === 0 || ready) && (
              <Image
                key={image}
                src={photo(image)}
                className={index === i ? 'current' : ''}
                alt=""
                loading="eager"
                width={480}
                height={320}
                onLoad={() => loaded(i)}
                onError={() => failed(i)}
              />
            ),
        )}
      </div>
      <figcaption>
        {slides.length > 1 ? (
          <>
            <span>
              Foto {index + 1} dari {slides.length}
            </span>
            <span>Tiap {seconds} detik</span>
          </>
        ) : (
          <span>Satu foto tetap</span>
        )}
      </figcaption>
    </figure>
  )
}

export function EditorAside({
  section,
  values,
  photoPreview,
  notice,
  id,
}: {
  section: Section
  values: Row
  photoPreview: string
  notice?: string
  id?: string
}) {
  const page = section === 'halaman' ? id : section
  const welcome =
    section === 'sambutan'
      ? welcomeContent(
          {
            principal_name: readable(values.principal_name),
            welcome_message: readable(values.welcome_message),
            principal_image: readable(values.principal_image),
          },
          [],
        )
      : null
  const slides = page === 'beranda' ? (values.slides as string[]) : null
  const img = welcome?.picture || readable(values.image || values.logo)
  const preview = Boolean(
    welcome || img || ['berita', 'karya', 'fasilitas', 'guru', 'beranda', 'galeri'].includes(section),
  )
  const label = welcome?.name || readable(values.title || values.name || values.greeting) || ''
  const text =
    welcome?.paragraphs.slice(0, 2).join('\n') ||
    readable(values.excerpt || values.intro || values.lead || values.alt || values.role)
  return (
    <aside className="dash-editor-side">
      {preview && (
        <div className={'dash-panel dash-preview' + (welcome ? ' portrait' : '')} data-section={section}>
          <span>Pratinjau</span>
          {slides ? (
            <HeroPreview slides={slides} seconds={Number(values.interval)} key={slides.join(':')} />
          ) : (
            (photoPreview || img) && (
              <Image alt="" src={photoPreview || photo(img)} loading="eager" width={480} height={320} />
            )
          )}
          {label ? (
            <h2>{label}</h2>
          ) : (
            <p>Judul, gambar, dan deskripsi akan muncul saat Anda mengisi formulir.</p>
          )}
          {welcome && <small>Kepala Sekolah</small>}
          {text && <p>{text}</p>}
        </div>
      )}
      {notice && (
        <div className="dash-note">
          <Info size={17} />
          <p>{notice}</p>
        </div>
      )}
      {section === 'halaman' && page && Object.hasOwn(paths, page) && (
        <Link className="dash-side-link" prefetch={false} href={'/dashboard/' + page}>
          Kelola data bagian ini
          <ChevronRight size={16} />
        </Link>
      )}
      {['profil', 'ppdb', 'kontak'].includes(section) && (
        <Link className="dash-side-link" href={'/dashboard/halaman/' + section} prefetch={false}>
          {section === 'ppdb'
            ? 'Atur panduan, berkas, dan FAQ'
            : section === 'kontak'
              ? 'Pengantar dan media sosial'
              : 'Ubah pengantar halaman'}
          <ChevronRight size={16} />
        </Link>
      )}
      {section === 'kontak' && (
        <Link className="dash-side-link" href="/petunjuk-arah" target="_blank">
          Lihat peta sekolah
          <ChevronRight size={16} />
        </Link>
      )}
      {section === 'beranda' && (
        <Link className="dash-side-link" href="/dashboard/sambutan" prefetch={false}>
          Ubah sambutan
          <ChevronRight size={16} />
        </Link>
      )}
    </aside>
  )
}

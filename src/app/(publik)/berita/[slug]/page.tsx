import { ViewTransition } from 'react'
import { notFound } from 'next/navigation'
import Link from '@/components/site-link'
import Image from '@/components/site-image'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getSite } from '@/lib/supabase'
import { dateText, photo } from '@/lib/format'
import { Reference, More } from '@/components/shared'

export async function generateStaticParams() {
  const { posts } = await getSite()
  return posts.map(({ slug }) => ({ slug }))
}

type Props = { params: Promise<{ slug: string }> }
async function findPost({ params }: Props) {
  const { slug } = await params
  const { posts, gallery } = await getSite()
  const post = posts.find((p) => p.slug === slug)
  if (!post) notFound()
  return {
    post,
    image: gallery.find((g) => g.image === post.image),
    others: posts.filter((p) => p.slug !== slug).slice(0, 3),
  }
}
export async function generateMetadata(props: Props) {
  const { post } = await findPost(props)
  return {
    title: post.title,
    description: post.excerpt,
    openGraph: { type: 'article', publishedTime: post.date },
  }
}
export default async function ArticlePage(props: Props) {
  const { post: p, image, others } = await findPost(props)
  return (
    <article className="wrap article-page">
      <header>
        <Link href="/berita" className="more">
          <ChevronLeft size={17} /> Berita &amp; Pengumuman
        </Link>
        <h1>{p.title}</h1>
        <div className="post-meta">
          {p.category} <time dateTime={p.date}>{dateText(p.date)}</time>
        </div>
      </header>
      <figure>
        <ViewTransition name={'berita-' + p.slug} share="feature-photo" default="none">
          <div>
            <Image
              src={photo(p.image)}
              alt={image?.alt || p.title}
              preload
              fill
              sizes="(max-width: 800px) 95vw, 1060px"
              quality={85}
            />
          </div>
        </ViewTransition>
        {(image?.is_illustration ?? !p.image.startsWith('unggah-')) && (
          <figcaption>Ilustrasi AI untuk {p.category.toLowerCase()} sekolah.</figcaption>
        )}
      </figure>
      <div className="two-col">
        <div className="prose">
          {p.body.map((t, i) => (
            <p key={i}>{t}</p>
          ))}
          {p.slug === 'persiapan-masuk-kelas-satu' && <More href="/ppdb">Lihat panduan PPDB</More>}
          {p.sources.length > 0 && (
            <section className="article-sources">
              <h2>Sumber informasi</h2>
              {p.sources.map(([label, href]) => (
                <Reference key={href} href={href}>
                  {label}
                </Reference>
              ))}
            </section>
          )}
        </div>
        {!!others.length && (
          <aside>
            <h2>Baca juga</h2>
            <nav className="link-list" aria-label="Baca juga">
              {others.map((item) => (
                <Link href={'/berita/' + item.slug} key={item.slug}>
                  <span>
                    <strong>{item.title}</strong>
                    <small>{dateText(item.date)}</small>
                  </span>
                  <ChevronRight />
                </Link>
              ))}
            </nav>
          </aside>
        )}
      </div>
    </article>
  )
}

'use client'
import { useState, ViewTransition } from 'react'
import Link from '@/components/site-link'
import Image from '@/components/site-image'
import { ChevronRight, Search, X } from 'lucide-react'
import { photo, dateText } from '@/lib/format'
import type { Article } from '@/lib/schema'

export function NewsList({ posts }: { posts: Article[] }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Semua')
  const categories = ['Semua', ...new Set(posts.map((p) => p.category))]
  const visible = posts.filter(
    (p) =>
      (category === 'Semua' || category === p.category) &&
      [p.title, p.excerpt, p.category, ...p.body]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  return (
    <>
      <div className="news-filters">
        <div role="group" className="pills" aria-label="Jenis publikasi">
          {categories.map((c) => (
            <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="filter-input">
          <Search size={18} />
          <input
            aria-label="Cari berita"
            type="search"
            placeholder="Cari berita"
            maxLength={100}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button aria-label="Hapus pencarian" onClick={() => setQuery('')}>
              <X size={18} />
            </button>
          )}
        </div>
      </div>
      <div className="cards">
        {visible.map((p) => (
          <Link className="card" key={p.slug} href={'/berita/' + p.slug}>
            <ViewTransition name={'berita-' + p.slug} share="feature-photo" default="none">
              <div className="card-image">
                <Image
                  src={photo(p.image)}
                  alt=""
                  fill
                  sizes="(max-width: 600px) 96vw, (max-width: 900px) 48vw, 32vw"
                />
              </div>
            </ViewTransition>
            <small>
              {p.category} <time dateTime={p.date}>{dateText(p.date)}</time>
            </small>
            <h3>{p.title}</h3>
            <p>{p.excerpt}</p>
            <span className="more">
              Baca selengkapnya <ChevronRight size={16} />
            </span>
          </Link>
        ))}
      </div>
      <div role="status">
        {visible.length === 0 ? (
          <div className="empty">
            <h2>Berita tidak ditemukan</h2>
            <p>Coba kata kunci lain atau lihat semua kategori.</p>
            <button
              className="btn secondary"
              onClick={() => {
                setCategory('Semua')
                setQuery('')
              }}
            >
              Tampilkan semua
            </button>
          </div>
        ) : (
          <span className="sr-only">{visible.length} publikasi ditemukan.</span>
        )}
      </div>
    </>
  )
}

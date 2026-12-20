'use client'
import { useState, ViewTransition } from 'react'
import Link from '@/components/site-link'
import Image from '@/components/site-image'
import { ChevronRight, Search, X, Palette } from 'lucide-react'
import { photo } from '@/lib/format'
import type { Work } from '@/lib/schema'

type Listing = Pick<
  Work,
  'image' | 'title' | 'slug' | 'category' | 'creator' | 'creator_type' | 'is_example' | 'excerpt'
>
export function Works({ items }: { items: Listing[] }) {
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(12)
  const categories = [...new Set(items.map((w) => w.category))].sort((a, b) => a.localeCompare(b, 'id'))
  const matching = items.filter(
    (w) =>
      (!category || w.category === category) &&
      [w.title, w.slug.replaceAll('-', ' '), w.creator, w.creator_type, w.excerpt, w.category]
        .join(' ')
        .toLocaleLowerCase('id')
        .includes(query.trim().toLocaleLowerCase('id')),
  )
  function reset() {
    setCategory('')
    setQuery('')
    setLimit(12)
  }
  if (!items.length)
    return (
      <div className="empty works-empty">
        <Palette size={32} />
        <h2>Belum ada karya</h2>
        <p>Karya yang dipublikasikan sekolah akan tampil di sini.</p>
      </div>
    )
  return (
    <>
      <div className="news-filters">
        <div className="pills" role="group" aria-label="Kategori karya">
          {['', ...categories].map((c) => (
            <button
              key={c}
              aria-pressed={category === c}
              onClick={() => {
                setCategory(c)
                setLimit(12)
              }}
            >
              {c || 'Semua'}
            </button>
          ))}
        </div>
        <div className="filter-input">
          <Search size={18} />
          <input
            type="search"
            maxLength={100}
            value={query}
            placeholder="Cari judul atau pembuat"
            aria-label="Cari karya"
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(12)
            }}
          />
          {query && (
            <button aria-label="Hapus pencarian" onClick={() => setQuery('')}>
              <X size={18} />
            </button>
          )}
        </div>
      </div>
      <p className="sr-only" role="status">
        {matching.length} karya ditemukan.
      </p>
      <div className="work-grid">
        {matching.slice(0, limit).map((w) => (
          <Link href={'/karya/' + w.slug} key={w.slug} className="work-card">
            <ViewTransition name={'karya-' + w.slug} share="feature-photo" default="none">
              <div className="work-cover">
                <Image
                  src={photo(w.image)}
                  alt=""
                  fill
                  sizes="(max-width:630px) 92vw, (max-width:960px) 45vw, 30vw"
                />
                {w.is_example && <span>Contoh</span>}
              </div>
            </ViewTransition>
            <div className="work-label">
              {w.category}
              <span>{w.creator}</span>
            </div>
            <h2>{w.title}</h2>
            <p>{w.excerpt}</p>
            <span className="more">
              Lihat karya <ChevronRight size={16} />
            </span>
          </Link>
        ))}
      </div>
      {matching.length > limit && (
        <div className="work-next">
          <button className="btn secondary" onClick={() => setLimit(limit + 12)}>
            Tampilkan lebih banyak
          </button>
        </div>
      )}
      {!matching.length && (
        <div className="empty">
          <h2>Karya tidak ditemukan</h2>
          <p>Coba judul, nama pembuat, atau kategori lain.</p>
          <button className="btn secondary" onClick={reset}>
            Tampilkan semua karya
          </button>
        </div>
      )}
    </>
  )
}

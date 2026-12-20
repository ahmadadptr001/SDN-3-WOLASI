import Link from '@/components/site-link'
import { ChevronRight, Search } from 'lucide-react'
import { search, searchIndex } from '@/lib/search'
import { getSite } from '@/lib/supabase'

export const metadata = { title: 'Pencarian', robots: { index: false, follow: true } }
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const { q } = await searchParams
  const term = typeof q === 'string' ? q.trim().slice(0, 100) : ''
  const items = searchIndex(await getSite())
  const results = term
    ? search(items, term)
    : items.filter((item) => ['/ppdb', '/kontak', '/profil', '/guru', '/fasilitas'].includes(item.href))
  return (
    <div className="wrap search-page">
      <h1>Cari di situs sekolah</h1>
      <form className="search-box" action="/cari" role="search">
        <Search />
        <input
          key={term}
          type="search"
          name="q"
          defaultValue={term}
          maxLength={100}
          placeholder="Misalnya, pendaftaran kelas I"
          autoFocus
          aria-label="Kata kunci"
          required
        />
        <button className="btn primary" type="submit">
          Cari
        </button>
      </form>
      <h2 aria-live="polite">{term ? results.length + ' hasil untuk “' + term + '”' : 'Tautan cepat'}</h2>
      {results.length ? (
        <div className="link-list">
          {results.map((item) => (
            <Link key={item.href} href={item.href}>
              <span>
                <strong>{item.title}</strong>
                <small>{item.description}</small>
              </span>
              <ChevronRight />
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty">
          <p>Coba kata kunci yang lebih pendek, seperti “guru”, “PPDB”, atau “alamat”.</p>
          <Link href="/cari" className="more">
            Kembali ke tautan cepat <ChevronRight size={17} />
          </Link>
        </div>
      )}
    </div>
  )
}

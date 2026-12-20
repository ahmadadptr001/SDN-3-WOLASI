'use client'
import Link from '@/components/site-link'
import Image from './media-sources'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ExternalLink,
  Eye,
  EyeOff,
  Inbox,
  MailCheck,
  MailOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  basePath,
  description,
  initials,
  paths,
  sections,
  singular,
  type Account,
} from '@/lib/dashboard/catalog'
import type { Collection } from '@/lib/dashboard/definitions'
import type { Entry } from '@/lib/dashboard/data'
import { photo } from '@/lib/format'
import { Feedback, Busy, Confirmation } from './common'
import { send, type Outcome } from './request'

type Props = { section: Collection; items: Entry[]; account: Account }
export function ContentList({ section, items, account }: Props) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [cursor, setCursor] = useState(0)
  const [pendingId, setPending] = useState('')
  const [result, setResult] = useState<Outcome>()
  const [transitioning, refresh] = useTransition()
  const router = useRouter()
  const path = basePath(section)
  const kind = singular[section]
  const gallery = section === 'galeri',
    inbox = section === 'pesan',
    users = section === 'pengguna'
  const statuses = Array.from(
    new Set(items.map((item) => item.state).filter((state): state is string => Boolean(state))),
  )
  const limit = gallery ? 12 : 10
  const visible = items.filter(
    (item) =>
      (!filter || filter === item.state) &&
      [item.title, item.note, item.info, item.id]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const current = Math.min(cursor, Math.max(0, Math.ceil(visible.length / limit) - 1))
  const rows = visible.slice(current * limit, (current + 1) * limit)
  const busy = Boolean(pendingId) || transitioning
  async function update(item: Entry, action: 'delete' | 'toggle') {
    if (busy) return
    setPending(item.id)
    setResult(undefined)
    const response = await send('/api/dashboard/' + section, { action, id: item.id, revision: item.revision })
    setPending('')
    setResult(response)
    if (response.ok) refresh(() => router.refresh())
  }
  function actions(item: Entry, href: string) {
    const title = inbox
      ? item.value
        ? 'Tandai belum selesai'
        : 'Tandai selesai'
      : gallery
        ? item.value
          ? 'Sembunyikan dari galeri'
          : 'Tampilkan di galeri'
        : item.value
          ? 'Kembalikan ke draf'
          : 'Terbitkan'
    const Toggle = inbox ? (item.value ? MailOpen : MailCheck) : item.value ? EyeOff : Eye
    const message = gallery
      ? 'Pengaturan ini hanya memengaruhi halaman Galeri.'
      : item.value
        ? 'Konten ini tidak lagi tampil untuk pengunjung.'
        : 'Konten dan medianya akan tersedia untuk pengunjung sesuai tanggal terbit.'
    const edit = inbox ? 'Buka pesan' : 'Edit ' + item.title
    return (
      <div className="dash-row-actions">
        {pendingId === item.id ? (
          <Busy />
        ) : (
          <>
            {item.preview && (
              <a
                className="dash-icon"
                href={item.preview}
                aria-label={'Lihat ' + item.title}
                title="Lihat di situs"
                rel="noreferrer"
                target="_blank"
              >
                <ExternalLink size={16} />
              </a>
            )}
            <Link className="dash-icon" href={href} aria-label={edit} title={edit} prefetch={false}>
              {inbox ? <MailOpen size={17} /> : <Pencil size={16} />}
            </Link>
            {item.value !== undefined &&
              (inbox ? (
                <button
                  className="dash-icon"
                  aria-label={title}
                  title={title}
                  disabled={busy}
                  onClick={() => update(item, 'toggle')}
                >
                  <Toggle size={17} />
                </button>
              ) : (
                <Confirmation
                  trigger={<Toggle size={17} />}
                  title={title + ' “' + item.title + '”'}
                  body={message}
                  action={title}
                  onConfirm={() => update(item, 'toggle')}
                  disabled={busy}
                  positive={!item.value}
                />
              ))}
            {!users && (!inbox || account.role === 'admin') && (
              <Confirmation
                trigger={<Trash2 size={16} />}
                title={'Hapus ' + (inbox ? 'pesan dari ' : '') + item.title + '?'}
                body={
                  gallery
                    ? 'Gambar akan dihapus dari pustaka. Gambar yang masih digunakan harus diganti dahulu.'
                    : 'Tindakan ini menghapus data secara permanen.'
                }
                action="Hapus"
                onConfirm={() => update(item, 'delete')}
                disabled={busy}
              />
            )}
          </>
        )}
      </div>
    )
  }
  return (
    <>
      <div className="dash-head">
        <div>
          <h1>{sections[section]}</h1>
          <p>{description[section]}</p>
        </div>
        <div className="dash-actions">
          {paths[section] && (
            <a href={paths[section]} className="dash-btn" target="_blank" rel="noreferrer">
              <ExternalLink size={16} />
              Lihat situs
            </a>
          )}
          {!inbox && (
            <Link className="dash-btn dash-primary" href={path + '/baru'} prefetch={false}>
              {gallery ? <Upload size={17} /> : <Plus size={19} />}
              {gallery ? 'Unggah gambar' : 'Tambah ' + kind}
            </Link>
          )}
        </div>
      </div>
      <div className="dash-list-wrap">
        <Feedback outcome={result} />
        <section className="dash-panel dash-list" aria-label={sections[section]}>
          <div className="dash-filters">
            <div className="dash-search">
              <Search size={17} />
              <input
                type="search"
                value={query}
                maxLength={120}
                aria-label="Cari data"
                placeholder={'Cari ' + (inbox ? 'pesan' : kind) + '…'}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setCursor(0)
                }}
              />
              {query && (
                <button
                  aria-label="Hapus pencarian"
                  onClick={() => {
                    setQuery('')
                    setCursor(0)
                  }}
                >
                  <X size={17} />
                </button>
              )}
            </div>
            {(statuses.length > 0 || filter) && (
              <div className="dash-filter-select">
                <select
                  aria-label="Filter status"
                  value={filter}
                  onChange={(event) => {
                    setFilter(event.target.value)
                    setCursor(0)
                  }}
                >
                  <option value="">Semua status</option>
                  {Array.from(new Set([...statuses, ...(filter ? [filter] : [])])).map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
                <ChevronsUpDown size={15} />
              </div>
            )}
            <span className="dash-count" role="status">
              {visible.length} {inbox ? 'pesan' : kind}
            </span>
          </div>
          {!rows.length ? (
            <div className="dash-empty">
              <Inbox size={30} />
              <h2>{items.length ? 'Tidak ada hasil' : 'Belum ada ' + (inbox ? 'pesan' : kind)}</h2>
              <p>
                {items.length
                  ? 'Gunakan kata kunci atau filter lain.'
                  : inbox
                    ? 'Pertanyaan yang dikirim melalui situs akan muncul di sini.'
                    : 'Pilih tombol di atas untuk menambahkan data pertama.'}
              </p>
              {(query || filter) && (
                <button
                  onClick={() => {
                    setQuery('')
                    setFilter('')
                    setCursor(0)
                  }}
                  className="dash-btn"
                >
                  Atur ulang
                </button>
              )}
            </div>
          ) : (
            <div className={gallery ? 'dash-media-grid' : 'dash-rows'}>
              {rows.map((item, index) => {
                const href = item.own ? '/dashboard/akun' : path + '/edit/' + item.id
                return (
                  <article key={item.id} className="dash-row">
                    <Link className="dash-row-link" href={href} prefetch={false}>
                      {item.image ? (
                        <Image
                          src={photo(item.image)}
                          className={section === 'guru' ? 'dash-teacher-thumb' : undefined}
                          loading={index < 4 ? 'eager' : 'lazy'}
                          alt=""
                          width={gallery ? 420 : 78}
                          height={gallery ? 292 : 60}
                          sizes={gallery ? '(max-width:600px) 85vw, 24vw' : undefined}
                        />
                      ) : ['guru', 'pengguna', 'pesan'].includes(section) ? (
                        <span className="dash-avatar">{initials(item.title)}</span>
                      ) : null}
                      <div>
                        <h2>
                          {item.title}
                          {item.own ? ' (Anda)' : ''}
                        </h2>
                        <p>
                          {item.info}
                          {item.example ? ' · Contoh' : ''}
                        </p>
                      </div>
                    </Link>
                    <div className="dash-row-meta">
                      {item.note && <small>{item.note}</small>}
                      {item.state && (
                        <span className="dash-status" data-state={item.state}>
                          {item.state}
                        </span>
                      )}
                    </div>
                    {actions(item, href)}
                  </article>
                )
              })}
            </div>
          )}
          {visible.length > limit && (
            <div className="dash-pagination">
              <button
                className="dash-icon"
                type="button"
                disabled={current === 0}
                onClick={() => setCursor(current - 1)}
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft size={18} />
              </button>
              Halaman {current + 1} dari {Math.ceil(visible.length / limit)}
              <button
                type="button"
                className="dash-icon"
                disabled={(current + 1) * limit >= visible.length}
                onClick={() => setCursor(current + 1)}
                aria-label="Halaman berikutnya"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

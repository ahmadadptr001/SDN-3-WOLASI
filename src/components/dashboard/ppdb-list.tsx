'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from '@/components/site-link'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FilePenLine,
  FolderOpen,
  Plus,
  Search,
  Settings2,
  UserRoundCheck,
  UsersRound,
  RefreshCw,
} from 'lucide-react'
import {
  availability,
  availabilityLabels,
  periodTitle,
  statuses,
  tracks,
  type Period,
  type ListItem,
  type Status,
  type Recovery,
} from '@/lib/ppdb/model'
import { dateText } from '@/lib/format'
import { sendAdmission, type ResponseData } from '../ppdb/request'
import { Busy, Feedback } from './common'
import { RecoveryQueue } from './ppdb-recovery'
import { DeletePeriod, periodLocked } from './delete-period'

export function AdmissionList({
  periods,
  items,
  selected,
  recoveries = [],
}: {
  periods: Period[]
  items: ListItem[]
  selected?: string
  recoveries?: Recovery[]
}) {
  const router = useRouter()
  const active = periods.find((p) => p.enabled)
  const [chosen, setCurrent] = useState(
    periods.find((p) => p.id === selected)?.id ?? active?.id ?? periods[0]?.id,
  )
  const period = periods.find((p) => p.id === chosen) ?? active ?? periods[0]
  const current = period?.id
  const [query, setQuery] = useState('')
  const [state, setState] = useState('')
  const [track, setTrack] = useState('')
  const [page, setPage] = useState(0)
  const [toggling, setToggling] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const busy = toggling || deleting
  const [result, setResult] = useState<ResponseData>()
  const all = items.filter((a) => a.period_id === current)
  const count = (...states: Status[]) => all.filter((a) => states.includes(a.status)).length
  const applied = all.filter((a) => a.submitted_at && a.status !== 'withdrawn').length
  const occupied = count('accepted', 'enrolled')
  const filtered = all.filter(
    (a) =>
      (state === '' || a.status === state) &&
      (!track || a.track === track) &&
      (a.child_name + ' ' + a.code).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const perPage = 12
  const max = Math.max(0, Math.ceil(filtered.length / perPage) - 1)
  const index = Math.min(page, max)
  const showing = filtered.slice(index * perPage, (index + 1) * perPage)
  const clear = () => {
    setPage(0)
    setQuery('')
    setState('')
    setTrack('')
  }
  async function toggle(p: Period) {
    if (
      busy ||
      !confirm(
        p.enabled
          ? 'Nonaktifkan pendaftaran baru pada periode ini?'
          : 'Aktifkan periode untuk menerima pengajuan sesuai jadwal?',
      )
    )
      return
    setToggling(true)
    const reply = await sendAdmission('panitia', {
      action: 'enable',
      id: p.id,
      revision: p.revision,
      enabled: !p.enabled,
    })
    setResult(reply)
    if (reply.ok) router.refresh()
    setToggling(false)
  }
  return (
    <div className="admissions">
      <div className="dash-head">
        <div>
          <h1>Penerimaan murid</h1>
          <p>Kelola periode, periksa berkas, dan catat hasil penerimaan kelas I.</p>
        </div>
        <div className="dash-actions">
          <Link className="dash-btn" href="/dashboard/ppdb/informasi" prefetch={false}>
            <FilePenLine size={17} />
            Informasi publik
          </Link>
          <Link className="dash-btn dash-primary" href="/dashboard/ppdb/periode/baru" prefetch={false}>
            <Plus size={18} />
            Buat periode
          </Link>
        </div>
      </div>
      {!period && <Feedback outcome={result} />}
      {!period ? (
        <section className="dash-panel admission-start">
          <div className="admission-spot">
            <CalendarDays size={29} />
          </div>
          <h2>Belum ada periode penerimaan</h2>
          <p>
            Atur tahun ajaran, jadwal, kuota, jalur, dan berkas wajib. Formulir publik tetap tertutup sampai
            Anda mengaktifkan periode.
          </p>
          <Link className="dash-btn dash-primary" prefetch={false} href="/dashboard/ppdb/periode/baru">
            Siapkan periode pertama
            <ChevronRight size={15} />
          </Link>
          <a className="dash-inline" href="/ppdb" target="_blank" rel="noreferrer">
            Lihat panduan publik
            <ExternalLink size={15} />
          </a>
        </section>
      ) : (
        <>
          <section className="dash-panel admission-period">
            <div className="admission-period-head">
              <select
                aria-label="Periode pendaftaran"
                disabled={busy}
                value={current}
                onChange={(e) => {
                  setCurrent(e.target.value)
                  clear()
                  setResult(undefined)
                }}
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {periodTitle(p)}
                    {p.enabled ? ' · Aktif' : ''}
                  </option>
                ))}
              </select>
              <span
                className="admission-chip"
                data-state={period.enabled ? availability(period) : 'inactive'}
              >
                {period.enabled ? availabilityLabels[availability(period)] : 'Nonaktif'}
              </span>
              <div className="dash-actions">
                <button type="button" className="dash-btn" disabled={busy} onClick={() => toggle(period)}>
                  {toggling && <Busy />}
                  {period.enabled ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
                <Link className="dash-btn" prefetch={false} href={'/dashboard/ppdb/periode/' + period.id}>
                  <Settings2 size={16} />
                  Atur periode
                </Link>
                <DeletePeriod
                  key={period.id}
                  period={period}
                  locked={all.length > 0}
                  busy={busy}
                  deleting={deleting}
                  setDeleting={setDeleting}
                  onResult={(response) => {
                    setResult(response)
                    if (!response.ok) return
                    clear()
                    const next = periods.filter((p) => p.id !== period.id)
                    setCurrent((next.find((p) => p.enabled) ?? next[0])?.id)
                    if (selected) router.replace('/dashboard/ppdb', { scroll: false })
                    router.refresh()
                  }}
                />
              </div>
            </div>
            <p>
              {dateText(period.opens_on)} – {dateText(period.closes_on)} WITA · Perbaikan hingga{' '}
              {dateText(period.correct_until)}
            </p>
            {all.length > 0 && <small className="period-lock">{periodLocked}</small>}
            <Feedback outcome={result} />
            <div className="admission-counts">
              {[
                { title: 'Pengajuan masuk', icon: FolderOpen, value: applied },
                { title: 'Perlu verifikasi', icon: ClipboardCheck, value: count('submitted') },
                { title: 'Kursi terisi', icon: UsersRound, value: occupied + ' / ' + period.capacity },
                { title: 'Daftar ulang', icon: UserRoundCheck, value: count('enrolled') },
              ].map(({ icon: Icon, title, value }) => (
                <div key={title}>
                  <span>
                    <Icon size={19} />
                    {title}
                  </span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </section>
          <RecoveryQueue entries={recoveries} periods={periods} />
          <section className="dash-panel admission-list">
            <div className="dash-panel-title">
              <h2>Daftar calon murid</h2>
              <button type="button" className="dash-inline" onClick={() => router.refresh()}>
                <RefreshCw size={15} />
                Segarkan
              </button>
            </div>
            <div className="admission-filters">
              <div className="dash-search">
                <Search size={17} />
                <input
                  type="search"
                  value={query}
                  aria-label="Cari calon murid"
                  placeholder="Cari nama atau nomor pendaftaran"
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setPage(0)
                  }}
                />
              </div>
              <select
                aria-label="Filter jalur"
                value={track}
                onChange={(e) => {
                  setTrack(e.target.value)
                  setPage(0)
                }}
              >
                <option value="">Semua jalur</option>
                {period.tracks.map((key) => (
                  <option key={key} value={key}>
                    {tracks[key]}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter status"
                value={state}
                onChange={(e) => {
                  setState(e.target.value)
                  setPage(0)
                }}
              >
                <option value="">Semua status</option>
                {Object.entries(statuses).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            {showing.length === 0 ? (
              <div className="dash-empty">
                <FolderOpen />
                <p>
                  {all.length ? 'Tidak ada pendaftar yang cocok.' : 'Belum ada pengajuan pada periode ini.'}
                </p>
                {all.length > 0 && (
                  <button type="button" className="dash-inline" onClick={clear}>
                    Atur ulang filter
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="admission-table">
                  <div className="admission-row admission-labels">
                    <span>Calon murid</span>
                    <span>Jalur</span>
                    <span>Diperbarui</span>
                    <span>Status</span>
                    <span />
                  </div>
                  {showing.map((item) => (
                    <Link
                      key={item.id}
                      prefetch={false}
                      className="admission-row"
                      href={'/dashboard/ppdb/pendaftar/' + item.id}
                    >
                      <span>
                        <strong>{item.child_name}</strong>
                        <small>{item.code}</small>
                      </span>
                      <span>{tracks[item.track]}</span>
                      <span>{dateText(item.updated_at, { dateStyle: 'medium' })}</span>
                      <span className="admission-chip" data-state={item.status}>
                        {statuses[item.status]}
                      </span>
                      <ChevronRight size={16} />
                    </Link>
                  ))}
                </div>
                <div className="admission-pager">
                  <span>
                    {index * perPage + 1}–{index * perPage + showing.length} dari {filtered.length} pengajuan
                  </span>
                  <div>
                    <button
                      type="button"
                      className="dash-icon"
                      aria-label="Halaman sebelumnya"
                      disabled={index === 0}
                      onClick={() => setPage(index - 1)}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      className="dash-icon"
                      aria-label="Halaman berikutnya"
                      disabled={index === max}
                      onClick={() => setPage(index + 1)}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}

import Link from '@/components/site-link'
import Image from './media-sources'
import {
  Building2,
  CalendarDays,
  Camera,
  ChartSpline,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  EllipsisVertical,
  ExternalLink,
  House,
  Images,
  Info,
  List,
  Mail,
  Megaphone,
  Newspaper,
  Palette,
  PencilLine,
  Plus,
  School,
  TrendingDown,
  TrendingUp,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { type Account, sections, dateToday } from '@/lib/dashboard/catalog'
import { type overview } from '@/lib/dashboard/data'
import { dateText, photo } from '@/lib/format'
import '@/app/dashboard/overview.css'

type OverviewData = Awaited<ReturnType<typeof overview>>
type Props = {
  member: Account
  data: OverviewData
  unread: number
  principalName?: string
  admission: boolean
  pendingAdmissions?: number
  banner?: string
}

const metrics = [
  ['berita', Newspaper, sections.berita],
  ['karya', Palette, sections.karya],
  ['galeri', Images, 'Gambar'],
  ['fasilitas', Building2, sections.fasilitas],
  ['guru', UsersRound, 'Profil tim'],
] as const

const activityIcons: Record<string, LucideIcon> = {
  [sections.beranda]: House,
  [sections.profil]: School,
  [sections.fasilitas]: Building2,
  [sections.galeri]: Images,
  [sections.karya]: Palette,
  [sections.berita]: Newspaper,
  [sections.ppdb]: UsersRound,
  [sections.guru]: UsersRound,
  [sections.sambutan]: UserRound,
  [sections.pesan]: Mail,
}
const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 })

function Trend({ count, delta }: { count: number; delta?: number }) {
  if (delta === undefined)
    return (
      <small className="dash-trend" title="Riwayat perubahan belum tersedia">
        —
      </small>
    )
  const Icon = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : ChartSpline
  const text =
    (delta === 0 ? 'Jumlah tetap' : delta > 0 ? 'Bertambah ' + delta : 'Berkurang ' + Math.abs(delta)) +
    ' dalam 7 hari terakhir'
  const previous = count - delta
  // Tampilkan jumlah penambahan jika belum ada nilai pembanding.
  const difference =
    previous > 0 ? percent.format(Math.abs(delta) / previous) : delta > 0 ? '+' + delta : percent.format(0)
  return (
    <small
      className="dash-trend"
      data-direction={delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'}
      title={text}
    >
      <Icon size={15} aria-hidden />
      <span aria-hidden>{difference}</span>
      <span className="sr-only">{text}</span>
    </small>
  )
}

function Publications({ items }: { items: OverviewData['publications'] }) {
  const today = dateToday()
  return (
    <section className="dash-panel dash-publications">
      <div className="dash-panel-title">
        <h2>
          <Megaphone size={22} />
          Publikasi terbaru
        </h2>
        <Link prefetch={false} href="/dashboard/berita">
          Kelola berita
          <ChevronRight size={16} />
        </Link>
      </div>
      {!items.length && (
        <div className="dash-empty">
          <Newspaper />
          <p>Berita dan karya yang Anda tulis akan terlihat di sini.</p>
        </div>
      )}
      <ul className="dash-recent">
        {items.map((item) => {
          const state = !item.published ? 'Draf' : item.date && item.date > today ? 'Terjadwal' : 'Terbit'
          const route = '/dashboard/' + item.type
          const edit = route + '/edit/' + item.slug
          const Icon = item.type === 'berita' ? CalendarDays : Palette
          return (
            <li key={item.type + item.slug}>
              <Link prefetch={false} href={edit}>
                <Image src={photo(item.image)} width={108} height={72} alt="" />
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    <Icon size={15} />
                    {sections[item.type]}
                    {item.date && ' · ' + dateText(item.date, { dateStyle: 'medium' })}
                  </small>
                </div>
                <span className="dash-status" data-state={state}>
                  {state}
                </span>
              </Link>
              <details className="dash-pop dash-post-menu" name="opsi-publikasi">
                <summary className="dash-icon" title="Opsi publikasi">
                  <EllipsisVertical size={21} aria-hidden />
                  <span className="sr-only">Opsi untuk {item.title}</span>
                </summary>
                <div className="dash-post-actions">
                  <Link prefetch={false} href={edit}>
                    <PencilLine size={18} aria-hidden />
                    Edit {item.type}
                  </Link>
                  {state === 'Terbit' && (
                    <a href={'/' + item.type + '/' + item.slug} target="_blank" rel="noreferrer">
                      <ExternalLink size={18} aria-hidden />
                      Lihat di situs
                      <span className="sr-only"> (tab baru)</span>
                    </a>
                  )}
                  <hr />
                  <Link prefetch={false} href={route}>
                    <List size={18} aria-hidden />
                    Semua {item.type}
                  </Link>
                </div>
              </details>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ActivityList({ events, start = 1 }: { events: OverviewData['changes']; start?: number }) {
  return (
    <ol start={start}>
      {events.map((event) => {
        const Icon = activityIcons[event.section] || PencilLine
        return (
          <li key={event.id}>
            <span className="dash-symbol">
              <Icon size={19} />
            </span>
            <div>
              <strong>{event.description}</strong>
              <small>
                {event.by} ·{' '}
                {dateText(event.created, {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </small>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function History({ events }: { events: OverviewData['changes'] }) {
  return (
    <section className="dash-panel dash-activity">
      <div className="dash-panel-title">
        <h2>
          <Clock3 size={21} />
          Aktivitas terakhir
        </h2>
      </div>
      {!events.length ? (
        <div className="dash-empty">
          <Check size={22} />
          <p>Riwayat perubahan akan muncul setelah konten disimpan.</p>
        </div>
      ) : (
        <ActivityList events={events.slice(0, 2)} />
      )}
      {events.length > 2 && (
        <details>
          <summary>
            <span>Lihat {events.length - 2} lagi</span>
            <span>Ringkas</span>
            <ChevronDown size={15} />
          </summary>
          <ActivityList events={events.slice(2)} start={3} />
        </details>
      )}
    </section>
  )
}

export function Overview({
  member,
  data,
  unread,
  principalName,
  admission,
  pendingAdmissions = 0,
  banner,
}: Props) {
  const time = dateText(new Date().toISOString(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  })
  const first = member.display_name.trim().split(/\s+/)[0]
  const info = [
    ['sambutan', UserRound, 'Sambutan kepala sekolah', principalName || 'Atur nama, foto, dan sambutan'],
    [
      'ppdb',
      UsersRound,
      'Penerimaan murid',
      pendingAdmissions
        ? pendingAdmissions + ' pengajuan perlu diverifikasi'
        : admission
          ? 'Kelola pendaftaran dan berkas'
          : 'Jadwal belum diumumkan',
    ],
    ['beranda', Camera, 'Foto beranda', 'Atur foto, urutan, dan jeda'],
  ] as const
  return (
    <div className="dash-overview">
      <div className="dash-greeting">
        <div className="dash-scenery" aria-hidden>
          <div>
            <Image
              src={photo(banner || 'sekolah')}
              alt=""
              fill
              sizes="(max-width: 720px) 100vw, (max-width: 1020px) 72vw, 58vw"
              loading="eager"
              fetchPriority="high"
            />
          </div>
        </div>
        <div>
          <h1>
            Halo, {first} <span aria-hidden>👋</span>
          </h1>
          <p>
            {time}
            <span className="metric-period">Tren 7 hari terakhir</span>
          </p>
        </div>
        <div className="dash-actions">
          <Link href="/dashboard/karya/baru" prefetch={false} className="dash-btn">
            <Palette size={19} />
            Tambah karya
          </Link>
          <Link href="/dashboard/berita/baru" prefetch={false} className="dash-btn dash-primary">
            <Plus size={21} />
            Tulis berita
          </Link>
        </div>
      </div>
      <section className="dash-overview-metrics" aria-label="Jumlah konten dan perubahan selama 7 hari">
        {metrics.map(([key, Icon, title]) => (
          <Link href={'/dashboard/' + key} prefetch={false} key={key}>
            <span className="dash-symbol">
              <Icon size={23} />
            </span>
            <span className="dash-metric-title">{title}</span>
            <div className="metric-value">
              <strong>{data.counts[key]}</strong>
              <Trend delta={data.deltas?.[key]} count={data.counts[key]} />
            </div>
          </Link>
        ))}
      </section>
      <div className="dash-overview-grid">
        <div className="dash-stack">
          <Publications items={data.publications} />
          {unread > 0 && (
            <section className="dash-panel dash-incoming">
              <span className="dash-symbol">
                <Mail size={20} />
              </span>
              <div>
                <h2>{unread} pesan perlu ditanggapi</h2>
                <p>Pertanyaan dari formulir kontak sekolah.</p>
              </div>
              <Link href="/dashboard/pesan" className="dash-btn" prefetch={false}>
                Buka pesan
                <ChevronRight size={15} />
              </Link>
            </section>
          )}
        </div>
        <div className="dash-stack">
          <section className="dash-panel dash-tasks">
            <div className="dash-panel-title">
              <h2>
                <Info size={21} />
                Informasi sekolah
              </h2>
            </div>
            {info.map(([key, Icon, title, caption]) => (
              <Link key={key} prefetch={false} href={'/dashboard/' + key}>
                <span className="dash-symbol">
                  <Icon size={23} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <small>{caption}</small>
                </div>
                <ChevronRight size={17} />
              </Link>
            ))}
          </section>
          <History events={data.changes} />
        </div>
      </div>
    </div>
  )
}

'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from '@/components/site-link'
import Image from './media-sources'
import { ElasticDrawer, type DrawerControl } from '@/components/elastic-drawer'
import {
  BookOpen,
  Building2,
  CalendarCheck2,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  CircleUserRound,
  ContactRound,
  ExternalLink,
  Files,
  House,
  Images,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageSquareQuote,
  Newspaper,
  Palette,
  PanelsTopLeft,
  School,
  ShieldCheck,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import { basePath, groups, initials, sections, type Section, type Account } from '@/lib/dashboard/catalog'
import { photo } from '@/lib/format'
import { send } from './request'
import { Feedback, Busy } from './common'

const icons: Record<Section, LucideIcon> = {
  ringkasan: House,
  pesan: Mail,
  beranda: PanelsTopLeft,
  sambutan: MessageSquareQuote,
  profil: School,
  statistik: ChartNoAxesCombined,
  akreditasi: ShieldCheck,
  guru: ContactRound,
  fasilitas: Building2,
  berita: Newspaper,
  karya: Palette,
  galeri: Images,
  ppdb: CalendarCheck2,
  kontak: MapPin,
  halaman: Files,
  pengguna: UsersRound,
  akun: CircleUserRound,
}
type Props = {
  section: Section
  member: Account
  name: string
  logo: string | null
  unread: number
  children: ReactNode
  detail?: boolean
}

function revealCurrentLink(nav?: HTMLElement | null) {
  const current = nav?.querySelector<HTMLElement>('a[aria-current="page"]')
  if (!nav?.clientHeight || !current) return
  const offset = current.getBoundingClientRect().bottom - nav.getBoundingClientRect().bottom
  if (offset > 0) nav.scrollTop += offset + 16
}

export function DashboardShell({ section, member, name, logo, unread, children, detail }: Props) {
  const drawer = useRef<DrawerControl>(null)
  const shell = useRef<HTMLDivElement>(null)
  const [notice, setNotice] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [failure, setFailure] = useState('')

  const revealInDrawer = useCallback((open: boolean) => {
    if (open)
      requestAnimationFrame(() =>
        revealCurrentLink(shell.current?.querySelector('#mobile-dashboard .dash-nav')),
      )
  }, [])

  useEffect(() => {
    // Tampilkan tautan aktif tanpa menggeser halaman konten.
    revealCurrentLink(shell.current?.querySelector('.dash-sidebar .dash-nav'))

    const menus = () => shell.current?.querySelectorAll<HTMLDetailsElement>('.dash-pop[open]')
    const dismiss = (e: Event) => {
      menus()?.forEach((menu) => {
        if (!menu.contains(e.target as Node)) menu.open = false
      })
    }
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape')
        menus()?.forEach((menu) => {
          menu.open = false
          menu.querySelector('summary')?.focus()
        })
    }
    const follow = (e: MouseEvent) => {
      const link = (e.target as Element).closest('.dash-pop a')
      const menu = link?.closest('details')
      if (menu) menu.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', close)
    document.addEventListener('click', follow)
    const id = window.setTimeout(() => {
      try {
        const msg = sessionStorage.getItem('wolasi-flash')
        if (msg) {
          setNotice(msg)
          sessionStorage.removeItem('wolasi-flash')
        }
      } catch {}
    }, 0)
    const timer = window.setTimeout(() => setNotice(''), 4500)
    return () => {
      clearTimeout(id)
      clearTimeout(timer)
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', close)
      document.removeEventListener('click', follow)
    }
  }, [section])

  async function logout() {
    if (signingOut) return
    if (
      document.querySelector('[data-unsaved="true"]') &&
      !confirm('Perubahan belum disimpan. Tetap keluar?')
    )
      return
    setSigningOut(true)
    const result = await send('/api/akses', { action: 'keluar' })
    if (result.ok) {
      window.location.replace('/login')
      return
    }
    setFailure(result.message)
    setSigningOut(false)
  }

  const panel = (
    <>
      <div className="dash-brand">
        <Image src={photo(logo || 'tut-wuri')} alt="" width={52} height={52} loading="eager" />
        <div>
          <strong>{name}</strong>
          <small>Panel pengelola</small>
        </div>
        <button
          className="dash-icon close-drawer"
          aria-label="Tutup menu"
          onClick={() => drawer.current?.close()}
        >
          <X size={20} />
        </button>
      </div>
      <nav aria-label="Menu dashboard" className="dash-nav drawer-scroll">
        {groups.map((g) => {
          const available = g.items.filter(
            (key) =>
              (key !== 'pengguna' || member.role === 'admin') && (!member.change_password || key === 'akun'),
          )
          return (
            available.length > 0 && (
              <div key={g.label}>
                <span className="dash-group-label">{g.label}</span>
                {available.map((key) => {
                  const Icon = icons[key]
                  return (
                    <Link
                      key={key}
                      prefetch={false}
                      href={basePath(key)}
                      aria-current={section === key ? 'page' : undefined}
                    >
                      <Icon size={19} aria-hidden />
                      {sections[key]}
                      {key === 'pesan' && unread > 0 && (
                        <span className="dash-badge" title={unread + ' pesan belum ditangani'}>
                          {unread > 99 ? '99+' : unread}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </div>
            )
          )
        })}
      </nav>
      <div className="dash-nav-bottom">
        <a href="/" target="_blank" rel="noreferrer">
          <BookOpen size={18} />
          Buka situs sekolah
          <ExternalLink size={15} />
        </a>
        <svg className="dash-wave" viewBox="0 0 300 39" preserveAspectRatio="none" aria-hidden>
          <path d="M0 0c39 4 78 39 151 34C211 30 268-15 300 30v9H0Z" />
          <path d="M0 39C51 16 86 17 142 32c64 17 113-31 158-27v34Z" />
        </svg>
      </div>
    </>
  )

  return (
    <div className="dash dash-shell" ref={shell}>
      <a href="#konten" className="skip-to-content">
        Lewati ke konten
      </a>
      <aside className="dash-sidebar">{panel}</aside>
      <ElasticDrawer
        id="mobile-dashboard"
        ref={drawer}
        label="Menu pengelola"
        breakpoint={1020}
        onChange={revealInDrawer}
      >
        {panel}
      </ElasticDrawer>
      <div className="dash-workspace">
        <header className="dash-toolbar">
          <button
            type="button"
            onClick={() => drawer.current?.open()}
            className="dash-icon open-drawer"
            aria-controls="mobile-dashboard"
            aria-label="Buka menu"
          >
            <Menu size={21} />
          </button>
          <nav className="dash-crumbs" aria-label="Posisi di dashboard">
            {member.change_password ? (
              <span>Dashboard</span>
            ) : (
              <Link href="/dashboard" prefetch={false}>
                <House size={18} />
                Dashboard
              </Link>
            )}
            <ChevronRight size={15} />
            {detail ? (
              <Link href={basePath(section)} prefetch={false}>
                {sections[section]}
              </Link>
            ) : (
              <b aria-current="page">{sections[section]}</b>
            )}
          </nav>
          <div className="dash-controls">
            {!member.change_password && (
              <Link
                href="/dashboard/pesan"
                prefetch={false}
                className="dash-icon dash-unread"
                aria-label={'Kotak pesan, ' + unread + ' belum ditangani'}
                title="Kotak pesan"
              >
                <Mail size={21} />
                {unread > 0 && <i />}
              </Link>
            )}
            <details className="dash-pop dash-user">
              <summary aria-controls="menu-akun">
                <span className="sr-only">Menu akun</span>
                <span className="dash-avatar">{initials(member.display_name)}</span>
                <span className="dash-user-name">
                  <strong>{member.display_name}</strong>
                  <small>{member.role === 'admin' ? 'Admin' : 'Operator'}</small>
                </span>
                <ChevronDown size={16} aria-hidden />
              </summary>
              <div className="dash-account-menu" id="menu-akun">
                <div className="dash-account-summary">
                  <span className="dash-avatar" aria-hidden>
                    {initials(member.display_name)}
                  </span>
                  <div>
                    <strong>{member.display_name}</strong>
                    <span className="dash-account-role">
                      <ShieldCheck size={14} aria-hidden />
                      {member.role === 'admin' ? 'Admin' : 'Operator'}
                    </span>
                  </div>
                </div>
                <nav aria-label="Pilihan akun">
                  {!member.change_password && (
                    <Link prefetch={false} href="/dashboard/akun">
                      <CircleUserRound size={18} aria-hidden />
                      Akun saya
                      <ChevronRight size={15} aria-hidden />
                    </Link>
                  )}
                  <Link prefetch={false} href="/dashboard/akun#keamanan">
                    <KeyRound size={18} aria-hidden />
                    Ganti kata sandi
                    <ChevronRight size={15} aria-hidden />
                  </Link>
                  <a href="/" target="_blank" rel="noreferrer">
                    <School size={18} aria-hidden />
                    Lihat situs sekolah
                    <ExternalLink size={15} aria-hidden />
                  </a>
                </nav>
                <div className="dash-signout">
                  <button type="button" disabled={signingOut} onClick={logout}>
                    {signingOut ? <Busy /> : <LogOut size={18} aria-hidden />}
                    {signingOut ? 'Sedang keluar…' : 'Keluar'}
                  </button>
                </div>
              </div>
            </details>
          </div>
        </header>
        <main id="konten" className="dash-main">
          {failure && <Feedback outcome={{ message: failure, status: 503, ok: false }} />}
          {notice && (
            <div className="dash-flash">
              <Feedback outcome={{ message: notice, status: 200, ok: true }} />
              <button aria-label="Tutup pesan status" onClick={() => setNotice('')}>
                <X size={16} />
              </button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  )
}

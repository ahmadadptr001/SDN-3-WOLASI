'use client'

import { photo } from '@/lib/format'
import Link from '@/components/site-link'
import Image from '@/components/site-image'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ElasticDrawer, type DrawerControl } from './elastic-drawer'
import {
  House,
  School,
  Building2,
  UsersRound,
  Images,
  Palette,
  Newspaper,
  Phone,
  ClipboardPenLine,
  ChevronDown,
  Menu,
  Search,
  X,
} from 'lucide-react'

const pages = [
  ['Beranda', '/'],
  ['Profil', '/profil'],
  ['Fasilitas', '/fasilitas'],
  ['Guru', '/guru'],
  ['Galeri', '/galeri'],
  ['Karya', '/karya'],
  ['Berita', '/berita'],
  ['Kontak', '/kontak'],
]
const mobileIcons = [House, School, Building2, UsersRound, Images, Palette, Newspaper, Phone]
const profile = [
  ['Profil Sekolah', '/profil'],
  ['Sambutan Kepala Sekolah', '/#sambutan'],
  ['Sejarah Sekolah', '/profil/sejarah'],
  ['Akreditasi', '/profil/akreditasi'],
  ['Data Murid', '/profil#data-murid'],
]

type BrandProps = { name: string; tagline: string; logo?: string | null }
export function Brand({ name, tagline, logo }: BrandProps) {
  return (
    <Link className="brand" href="/">
      <Image src={photo(logo || 'tut-wuri')} width={52} height={52} alt="" loading="eager" />
      <span>
        <strong>{name}</strong>
        <small>{tagline}</small>
      </span>
      <span className="sr-only">Beranda</span>
    </Link>
  )
}

type NavigationProps = BrandProps & { showWelcome: boolean }

export function Navigation(props: NavigationProps) {
  const path = usePathname()
  if (path === '/petunjuk-arah' || path === '/ppdb/daftar') return null
  return <SiteNavigation {...props} path={path} />
}

function SiteNavigation({ name, tagline, logo, showWelcome, path }: NavigationProps & { path: string }) {
  const [menu, setMenu] = useState(false)
  const [sub, setSub] = useState(false)
  const header = useRef<HTMLElement>(null)
  const drawer = useRef<DrawerControl>(null)
  const [expanded, setExpanded] = useState(false)
  const profileToggle = useRef<HTMLButtonElement>(null)
  function close() {
    setSub(false)
  }
  useEffect(() => {
    const outside = (e: Event) => {
      if (!header.current?.contains(e.target as Node)) close()
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (sub) {
        setSub(false)
        profileToggle.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [sub])

  return (
    <header
      ref={header}
      className={'site-header ' + (path === '/' ? 'on-home' : '')}
      onClick={(e) => {
        if ((e.target as Element).closest('a')) close()
      }}
    >
      <div className="wrap navigation">
        <Brand name={name} tagline={tagline} logo={logo} />
        <nav aria-label="Navigasi utama" className="nav-links">
          {pages.map(([label, href]) => {
            const current = path === href || path.startsWith(href + '/')
            return href === '/profil' ? (
              <div
                key={href}
                className="profile-menu"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setSub(false)
                }}
              >
                <button
                  type="button"
                  className={'nav-item ' + (current ? 'active' : '')}
                  ref={profileToggle}
                  aria-expanded={sub}
                  aria-controls="profile-links"
                  onClick={() => setSub(!sub)}
                >
                  Profil <ChevronDown size={15} strokeWidth={3} />
                </button>
                <div className="profile-links" id="profile-links" hidden={!sub}>
                  {profile
                    .filter(([, url]) => showWelcome || url !== '/#sambutan')
                    .map(([title, url]) => (
                      <Link key={url} href={url} aria-current={path === url ? 'page' : undefined}>
                        {title}
                      </Link>
                    ))}
                </div>
              </div>
            ) : (
              <Link
                key={href}
                href={href}
                aria-current={current ? 'page' : undefined}
                className={'nav-item ' + (current ? 'active' : '')}
              >
                {label}
              </Link>
            )
          })}
        </nav>
        <div className="nav-tools">
          <Link href="/cari" className="search-toggle" aria-label="Cari di situs">
            <Search size={19} strokeWidth={2.4} />
          </Link>
          <Link href="/ppdb" className="btn primary nav-ppdb">
            <ClipboardPenLine size={17} /> PPDB
          </Link>
          <button
            className="menu-toggle"
            type="button"
            aria-label="Buka menu"
            aria-controls="mobile-menu"
            aria-expanded={menu}
            onClick={() => {
              drawer.current?.open()
              setExpanded(false)
              setSub(false)
            }}
          >
            <Menu />
          </button>
        </div>
      </div>
      <ElasticDrawer ref={drawer} id="mobile-menu" label="Menu sekolah" onChange={setMenu}>
        <div className="mobile-brand">
          <Brand name={name} tagline={tagline} logo={logo} />
          <button type="button" aria-label="Tutup menu" data-dismiss-drawer className="mobile-dismiss">
            <X size={20} />
          </button>
        </div>
        <nav className="mobile-navigation drawer-scroll" id="menu" aria-label="Menu utama ponsel">
          {pages.map(([label, href], i) => {
            const Icon = mobileIcons[i]
            const current = path === href || path.startsWith(href + '/')
            const className = 'mobile-link' + (current ? ' active' : '')
            return (
              <div key={href} style={{ '--order': i } as CSSProperties}>
                {href === '/profil' ? (
                  <>
                    <button
                      type="button"
                      className={className}
                      aria-controls="mobile-profile"
                      aria-expanded={expanded}
                      onClick={() => setExpanded(!expanded)}
                    >
                      <Icon size={20} />
                      {label}
                      <ChevronDown size={17} />
                    </button>
                    <div
                      id="mobile-profile"
                      className={'mobile-sub' + (expanded ? ' expanded' : '')}
                      inert={!expanded}
                    >
                      <div>
                        {profile
                          .filter(([, url]) => showWelcome || url !== '/#sambutan')
                          .map(([title, url]) => (
                            <Link key={url} href={url} aria-current={path === url ? 'page' : undefined}>
                              {title}
                            </Link>
                          ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <Link className={className} href={href} aria-current={current ? 'page' : undefined}>
                    <Icon size={20} />
                    {label}
                  </Link>
                )}
              </div>
            )
          })}
        </nav>
        <div className="mobile-tools">
          <Link href="/cari" className="search-toggle" aria-label="Cari di situs">
            <Search size={19} />
          </Link>
          <Link href="/ppdb" className="btn primary">
            <ClipboardPenLine size={17} />
            Info PPDB
          </Link>
        </div>
      </ElasticDrawer>
    </header>
  )
}

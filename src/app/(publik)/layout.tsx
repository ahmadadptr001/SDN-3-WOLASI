import { ViewTransition } from 'react'
import { Navigation } from '@/components/navigation'
import { CelebrationCursor } from '@/components/celebration-cursor'
import { Footer } from '@/components/footer'
import { pageContent } from '@/lib/pages'
import { getSite } from '@/lib/supabase'
import './visitor-tools.css'

export const revalidate = 180

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const { school, pages } = await getSite()
  return (
    <>
      <a className="skip-to-content" href="#utama">
        Lewati ke isi utama
      </a>
      <Navigation
        name={school.name}
        tagline={school.tagline}
        logo={school.logo}
        showWelcome={school.show_welcome}
      />
      <ViewTransition name="site-page" default="none" update="page-flow">
        <main id="utama">{children}</main>
      </ViewTransition>
      <Footer school={school} social={pageContent(pages, 'kontak').social} />
      <CelebrationCursor />
    </>
  )
}

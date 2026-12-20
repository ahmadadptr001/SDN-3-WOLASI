import type { Metadata, Viewport } from 'next'
import { getSite } from '@/lib/supabase'
import { pageContent } from '@/lib/pages'
import { LoadingScreen } from '@/components/page-loading'
import localFont from 'next/font/local'
import './globals.css'
import './loading.css'
import './pages.css'
import './drawer.css'

const inter = localFont({
  src: '../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-inter',
})

export const viewport: Viewport = { themeColor: '#ffffff' }
export async function generateMetadata(): Promise<Metadata> {
  const { school, pages } = await getSite()
  return {
    title: { default: school.name + ' | ' + school.tagline, template: '%s | ' + school.name },
    description: pageContent(pages, 'beranda').lead,
    openGraph: { locale: 'id_ID', type: 'website', siteName: school.name },
  }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-scroll-behavior="smooth" className={inter.variable}>
      <body>
        <LoadingScreen />
        {children}
      </body>
    </html>
  )
}

import Link from '@/components/site-link'
import { ChevronLeft } from 'lucide-react'
import Image from '@/components/site-image'
import { Brand } from '@/components/navigation'
import { LoginForm } from '@/components/dashboard/login'
import { getSite } from '@/lib/supabase'
import { pageContent } from '@/lib/pages'
import { photo } from '@/lib/format'
import '../dashboard/dashboard.css'
export const metadata = { title: 'Masuk Pengelola', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
export default async function Login() {
  const { school, pages } = await getSite()
  return (
    <main className="dash login-shell">
      <section className="login-left">
        <Brand name={school.name} tagline={school.tagline} logo={school.logo} />
        <div className="login-center">
          <h1>Masuk ke dashboard</h1>
          <p>Gunakan akun admin atau operator yang telah terdaftar di sekolah.</p>
          <LoginForm />
          <p className="login-help">Lupa kata sandi? Hubungi admin sekolah untuk mengatur ulang akses.</p>
        </div>
        <Link href="/" className="login-back">
          <ChevronLeft size={17} /> Kembali ke situs sekolah
        </Link>
      </section>
      <aside className="login-visual" aria-hidden="true">
        <Image
          src={photo(pageContent(pages, 'beranda').image)}
          fill
          sizes="(max-width:780px) 30vw, 100vw"
          quality={85}
          loading="lazy"
          alt=""
        />
      </aside>
    </main>
  )
}

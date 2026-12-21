import Link from '@/components/site-link'
import {
  FaEnvelope,
  FaPhone,
  FaLocationDot,
  FaInstagram,
  FaFacebook,
  FaYoutube,
  FaTiktok,
  FaLink,
} from 'react-icons/fa6'
import type { School } from '@/lib/schema'
import { tel } from '@/lib/format'
import { Brand } from './navigation'
import { VisitorTools } from './visitor-tools'

export function SocialLinks({ links }: { links: [string, string][] }) {
  if (!links.length) return null
  return (
    <nav className="school-social" aria-label="Media sosial sekolah">
      {links.map(([label, url], i) => {
        const channel = label.toLowerCase()
        const Icon = channel.includes('instagram')
          ? FaInstagram
          : channel.includes('facebook')
            ? FaFacebook
            : channel.includes('youtube')
              ? FaYoutube
              : channel.includes('tiktok')
                ? FaTiktok
                : FaLink
        return (
          <a key={i} href={url} target="_blank" rel="noreferrer" aria-label={label} title={label}>
            <Icon aria-hidden="true" />
          </a>
        )
      })}
    </nav>
  )
}
export function Footer({ school, social }: { school: School; social: [string, string][] }) {
  return (
    <footer className="footer">
      <div className="wrap footer-main">
        <div className="footer-identity">
          <Brand name={school.name} tagline={school.tagline} logo={school.logo} />
          <SocialLinks links={social} />
          <VisitorTools school={school.name} />
        </div>
        <div className="footer-contact">
          <h2>Kontak Kami</h2>
          <Link href="/petunjuk-arah" prefetch={false}>
            <FaLocationDot />
            <span>
              {school.address}
              <br />
              {school.region}
            </span>
          </Link>
          <a href={tel(school.phone)}>
            <FaPhone />
            {school.phone}
          </a>
          <a href={'mailto:' + school.email}>
            <FaEnvelope />
            {school.email}
          </a>
        </div>
        <div className="footer-links">
          <h2>Tautan Penting</h2>
          <Link href="/ppdb">Penerimaan Murid Baru</Link>
          <Link href="/profil/akreditasi">Akreditasi Sekolah</Link>
          <Link href="/karya">Ruang Karya</Link>
          <Link href="/kontak">Hubungi Sekolah</Link>
        </div>
      </div>
      <div className="copyright">
        <div className="wrap">
          <span>
            © {new Date().getFullYear()} {school.name}.{' '}
            <Link href="/syarat-ketentuan#media">Keterangan ilustrasi</Link>
          </span>
          <span>
            <Link href="/login" prefetch={false}>
              Masuk Pengelola
            </Link>
            <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>
            <Link href="/syarat-ketentuan">Syarat &amp; Ketentuan</Link>
          </span>
        </div>
      </div>
    </footer>
  )
}

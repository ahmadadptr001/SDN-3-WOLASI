import 'server-only'
import { headers } from 'next/headers'

// Tautan pemulihan hanya boleh memakai domain dari konfigurasi server.
export function configuredOrigin() {
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  const configured = process.env.WOLASI_SITE_URL?.trim() || (domain ? 'https://' + domain : '')
  if (!configured) return null
  const url = new URL(configured)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw Error('Periksa URL situs sekolah.')
  return url.origin
}

export async function siteOrigin() {
  const configured = configuredOrigin()
  if (configured) return configured
  const host = (await headers()).get('host') ?? ''
  if (!/^[a-z0-9.-]+(:[0-9]{1,5})?$/i.test(host)) throw Error('Nama host tidak valid')
  const scheme = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https'
  return new URL(scheme + '://' + host).origin
}

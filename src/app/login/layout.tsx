import { redirect } from 'next/navigation'
import { identify } from '@/lib/dashboard/auth'

// Periksa sesi sebelum loading.tsx mulai mengirim halaman masuk.
export default async function LoginLayout({ children }: { children: React.ReactNode }) {
  const viewer = await identify().catch(() => null)
  if (viewer) redirect(viewer.member.change_password ? '/dashboard/akun' : '/dashboard')
  return children
}

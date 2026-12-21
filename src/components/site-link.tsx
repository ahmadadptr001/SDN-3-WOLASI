'use client'

import NextLink, { useLinkStatus } from 'next/link'
import type { ComponentProps } from 'react'
import { LoadingSignal } from '@/components/loading-signal'

// Detail berita, karya, dan fasilitas harus memeriksa slug sebelum mengirim status HTTP.
// Tampilkan indikator lewat tautan agar loading.tsx di induk tidak memulai respons 200 lebih dulu.
function PendingNavigation() {
  const { pending } = useLinkStatus()
  return pending ? <LoadingSignal /> : null
}

export default function SiteLink({ children, ...props }: ComponentProps<typeof NextLink>) {
  return (
    <NextLink {...props}>
      {children}
      <PendingNavigation />
    </NextLink>
  )
}

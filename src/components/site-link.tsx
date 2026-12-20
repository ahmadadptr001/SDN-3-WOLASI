'use client'

import NextLink, { useLinkStatus } from 'next/link'
import type { ComponentProps } from 'react'
import { LoadingSignal } from '@/components/loading-signal'

// Tautan tanpa pramuat bisa menunggu respons sebelum loading.tsx tersedia.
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

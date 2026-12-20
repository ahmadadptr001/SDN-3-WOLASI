'use client'
import { createContext, useContext, type ReactNode } from 'react'
import type { ImageProps } from 'next/image'
import Image from '@/components/site-image'

const MediaSources = createContext<Record<string, string>>({})

export function MediaProvider({ files, children }: { files: Record<string, string>; children: ReactNode }) {
  return <MediaSources value={files}>{children}</MediaSources>
}

export function useMediaSource(src: string) {
  const files = useContext(MediaSources)
  return files[src] || src
}

export default function DashboardImage({ src, alt, ...props }: ImageProps) {
  const url = useMediaSource(typeof src === 'string' ? src : '')
  return <Image src={url || src} alt={alt} {...props} />
}

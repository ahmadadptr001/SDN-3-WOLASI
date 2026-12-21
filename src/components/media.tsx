'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, X, Expand } from 'lucide-react'
import Image from '@/components/site-image'
import { photo } from '@/lib/format'
import { rememberGallery, useSavedGallery } from '@/lib/visitor-preferences'
import { useSwipe } from './use-swipe'
import type { Photo } from '@/lib/schema'

const portraitSamples = new Set([
  'galeri-kebun',
  'galeri-sains',
  'galeri-koridor',
  'galeri-baca',
  'galeri-taman',
])

export function Dialog({
  title,
  onClose,
  children,
  onStep,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  onStep?: (step: number) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const swipe = useSwipe((step) => onStep?.(step))
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="media-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') onStep?.(1)
        if (e.key === 'ArrowLeft') onStep?.(-1)
      }}
    >
      <div className="modal-inner" {...swipe}>
        <div className="modal-head">
          <h2 id="media-title">{title}</h2>
          <button type="button" className="round" aria-label="Tutup" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Gallery({ gallery }: { gallery: Photo[] }) {
  const [selection, setSelection] = useState<string>()
  const [current, setCurrent] = useState<number | null>(null)
  const categories = ['Semua', ...new Set(gallery.map((p) => p.category))]
  const saved = useSavedGallery()
  const category = selection ?? (categories.includes(saved) ? saved : 'Semua')
  const visible = gallery.filter((p) => category === 'Semua' || category === p.category)
  // Perkirakan gambar teratas setiap kolom masonry pada layar lebar.
  const perColumn = Math.ceil(visible.length / 3)
  const item = current === null ? null : visible[current]
  const step = (n: number) =>
    setCurrent((i) => (i === null ? null : (i + n + visible.length) % visible.length))
  return (
    <>
      <div className="pills" role="group" aria-label="Kategori galeri">
        {categories.map((c) => (
          <button
            key={c}
            aria-pressed={category === c}
            onClick={() => {
              setSelection(c)
              rememberGallery(c)
            }}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="gallery-grid" data-layout="masonry" data-count={visible.length}>
        {visible.map((p, i) => (
          <button
            type="button"
            className="gallery-card"
            data-photo={p.image}
            key={p.image}
            onClick={() => setCurrent(i)}
          >
            <Image
              src={photo(p.image)}
              alt={p.alt}
              loading={i % perColumn === 0 ? 'eager' : 'lazy'}
              width={portraitSamples.has(p.image) ? 933 : 1400}
              height={portraitSamples.has(p.image) ? 1400 : 933}
              sizes={
                visible.length === 1
                  ? '(max-width: 570px) 91vw, 550px'
                  : '(max-width: 920px) 46vw, (max-width: 1480px) 29vw, 414px'
              }
            />
            <Expand className="gallery-expand" aria-hidden size={18} />
            <span>
              <small>{p.category}</small>
              {p.title}
            </span>
          </button>
        ))}
      </div>
      {!visible.length && <p>Belum ada gambar untuk kategori ini.</p>}
      {item && current !== null && (
        <Dialog title={item.title} onStep={step} onClose={() => setCurrent(null)}>
          <div className="lightbox">
            <Image src={photo(item.image)} alt={item.alt} sizes="100vw" fill quality={90} />
            <button
              type="button"
              className="round previous"
              aria-label="Gambar sebelumnya"
              onClick={() => step(-1)}
            >
              <ChevronLeft size={19} />
            </button>
            <button
              type="button"
              className="round next"
              aria-label="Gambar berikutnya"
              onClick={() => step(1)}
            >
              <ChevronRight size={19} />
            </button>
          </div>
          <div aria-live="polite" className="modal-caption">
            {current + 1} dari {visible.length} · {item.is_illustration ? 'Ilustrasi AI · ' : ''}
            {item.alt}
          </div>
        </Dialog>
      )}
    </>
  )
}

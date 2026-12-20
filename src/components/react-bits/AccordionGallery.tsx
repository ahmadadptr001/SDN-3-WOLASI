// Adapted from React Bits Accordion Gallery by David Haz. See LICENSE.md.
// https://reactbits.dev/r/AccordionGallery-TS-CSS.json
// CSS drives the original flex, tilt and media transitions. No runtime tween library.
'use client'

import { useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import Link from '@/components/site-link'
import Image from '@/components/site-image'
import { ChevronRight } from 'lucide-react'
import './AccordionGallery.css'

export interface AccordionGalleryItem {
  image: string
  label: string
  link: string
  alt?: string
}

export interface AccordionGalleryProps {
  items: AccordionGalleryItem[]
  defaultIndex?: number
  expandRatio?: number
  parallax?: number
  tilt?: number
  trigger?: 'hover' | 'click'
  className?: string
  ariaLabel: string
}

const AccordionGallery = ({
  items,
  defaultIndex = 0,
  expandRatio = 0.42,
  parallax = 0.45,
  tilt = 2.7,
  trigger = 'hover',
  className = '',
  ariaLabel,
}: AccordionGalleryProps) => {
  const panelRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const count = items.length
  const [active, setActive] = useState(Math.min(Math.max(defaultIndex, 0), count - 1))
  const r = Math.min(Math.max(expandRatio, 0.2), 0.9)
  const grow = count > 1 ? (r * (count - 1)) / (1 - r) : 1

  const handleEnter = (i: number) => {
    if (trigger === 'hover') setActive(i)
  }

  const handleClick = (i: number, e: MouseEvent) => {
    if (i !== active && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault()
      setActive(i)
    }
  }

  const handleKeyDown = (i: number, e: KeyboardEvent) => {
    let next: number
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % count
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + count) % count
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = count - 1
    else return
    e.preventDefault()
    setActive(next)
    panelRefs.current[next]?.focus({ preventScroll: true })
  }

  if (!count) return null
  return (
    <div
      className={`accordion-gallery${className ? ` ${className}` : ''}`}
      role="group"
      aria-label={ariaLabel}
      style={{ '--ag-grow': grow, '--ag-media-size': r * 111 + 'cqw', '--ag-count': count } as CSSProperties}
    >
      {items.map((item, i) => {
        const isActive = i === active
        const rot = isActive ? 0 : i < active ? tilt : -tilt
        const drift = Math.max(-1.5, Math.min(1.5, active - i))
        const shift = drift * parallax * 6
        return (
          <Link
            key={item.link}
            ref={(el) => {
              panelRefs.current[i] = el
            }}
            className={`ag-panel${isActive ? ' ag-panel--active' : ''}`}
            style={{ '--ag-tilt': rot + 'deg', '--ag-shift': shift + '%' } as CSSProperties}
            href={item.link}
            prefetch={false}
            onClick={(e) => handleClick(i, e)}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') handleEnter(i)
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(':focus-visible')) setActive(i)
            }}
            onKeyDown={(e) => handleKeyDown(i, e)}
            aria-current={isActive ? 'true' : undefined}
          >
            <span className="ag-panel__frame">
              <span className="ag-panel__media">
                <Image
                  src={item.image}
                  alt={item.alt || ''}
                  draggable={false}
                  fill
                  fetchPriority="low"
                  sizes="(max-width: 580px) 82vw, (max-width: 900px) 75vw, 38vw"
                />
              </span>
              <span className="ag-panel__overlay" aria-hidden="true" />
            </span>
            <span className="ag-panel__label">
              <span className="ag-panel__text">{item.label}</span>
              <span className="ag-panel__detail" aria-hidden="true">
                Lihat detail <ChevronRight size={16} />
              </span>
            </span>
          </Link>
        )
      })}
    </div>
  )
}

export default AccordionGallery

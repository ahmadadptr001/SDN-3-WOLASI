'use client'

import { useEffect, useImperativeHandle, useRef, type Ref, type ReactNode } from 'react'
import { useSwipe } from './use-swipe'

export type DrawerControl = { open: () => void; close: () => void }

export function ElasticDrawer({
  ref,
  id,
  label,
  onChange,
  children,
  breakpoint = 1010,
}: {
  ref: Ref<DrawerControl>
  id: string
  label: string
  onChange?: (open: boolean) => void
  children: ReactNode
  breakpoint?: number
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const edge = useRef<SVGPathElement>(null)
  const frame = useRef(0)
  const position = useRef(0)
  const target = useRef(false)

  function animate(open: boolean) {
    const overlay = dialog.current,
      panel = sheet.current,
      shade = backdrop.current,
      path = edge.current
    if (!overlay || !panel || !shade || !path || target.current === open) return
    target.current = open
    cancelAnimationFrame(frame.current)
    const start = position.current
    const end = open ? 1 : 0
    if (open) {
      overlay.showModal()
      onChange?.(true)
      panel.querySelector('.drawer-scroll')?.scrollTo(0, 0)
    }
    overlay.dataset.state = open ? 'opening' : 'closing'
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : (open ? 555 : 385) * Math.min(1, Math.abs(end - start) + 0.15)
    const started = performance.now()
    const draw = (now: number) => {
      const t = duration ? Math.min(1, (now - started) / duration) : 1
      const ease = open ? 1 - (1 - t) ** 4 : t * t * (3 - 2 * t)
      const progress = start + (end - start) * ease
      position.current = progress
      // The centre of the leading edge stretches ahead of the panel, then springs back.
      const amplitude = open ? -62 : 49
      const pull = amplitude * Math.sin(t * Math.PI * (open ? 3.25 : 2.2)) * (1 - t) ** 1.75
      const x = 50 + pull
      const mid = 490 + Math.sin(t * 2 * Math.PI) * 105
      path.setAttribute(
        'd',
        'M50 0 H106 V1000 H50 C50 875 ' + x + ' ' + (mid + 195) + ' ' + x + ' ' + mid + ' S50 120 50 0Z',
      )
      panel.style.transform = 'translate3d(' + (1 - progress) * 101 + '%,0,0)'
      shade.style.opacity = String(progress)
      if (t < 1) {
        frame.current = requestAnimationFrame(draw)
        return
      }
      overlay.dataset.state = open ? 'opened' : 'closed'
      if (!open) {
        overlay.close()
        onChange?.(false)
      }
    }
    draw(started)
  }
  const swipe = useSwipe((step) => {
    if (step < 0) animate(false)
  })
  useImperativeHandle(ref, () => ({ open: () => animate(true), close: () => animate(false) }))
  useEffect(() => {
    const desktop = matchMedia('(min-width: ' + (breakpoint + 1) + 'px)')
    const hide = () => {
      if (!desktop.matches || !dialog.current?.open) return
      cancelAnimationFrame(frame.current)
      position.current = 0
      target.current = false
      dialog.current.close()
      onChange?.(false)
    }
    desktop.addEventListener('change', hide)
    return () => {
      cancelAnimationFrame(frame.current)
      desktop.removeEventListener('change', hide)
    }
  }, [breakpoint, onChange])
  return (
    <dialog
      id={id}
      className="elastic-drawer"
      aria-label={label}
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault()
        animate(false)
      }}
    >
      <div className="drawer-shade" ref={backdrop} aria-hidden="true" onClick={() => animate(false)} />
      <div
        className="drawer-sheet"
        ref={sheet}
        {...swipe}
        onClick={(event) => {
          if ((event.target as Element).closest('a,[data-dismiss-drawer]')) animate(false)
        }}
      >
        <svg aria-hidden="true" className="drawer-edge" viewBox="0 0 106 1000" preserveAspectRatio="none">
          <path fill="white" ref={edge} d="M50 0H106V1000H50Z" />
        </svg>
        <div className="drawer-page">{children}</div>
      </div>
    </dialog>
  )
}

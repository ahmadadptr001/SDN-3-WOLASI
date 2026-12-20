'use client'

import { useEffect, useRef, useState } from 'react'

export function useSlideshow<Element extends HTMLElement>(count: number, seconds: number) {
  const [index, setIndex] = useState(0)
  const [ready, setReady] = useState(false)
  const section = useRef<Element>(null)
  const available = useRef(new Set<number>())

  useEffect(() => {
    const hero = section.current
    if (!hero || !ready || count < 2) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    let timer: number | undefined

    const start = () => {
      window.clearInterval(timer)
      if (!visible || motion.matches || document.hidden || hero.matches(':focus-within')) return
      timer = window.setInterval(() => {
        // Lewati gambar yang belum selesai dimuat tanpa mengosongkan tampilan.
        for (let step = 1; step < count; step++) {
          const next = (index + step) % count
          if (available.current.has(next)) {
            setIndex(next)
            break
          }
        }
      }, seconds * 1000)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      start()
    })
    const pause = () => window.clearInterval(timer)
    observer.observe(hero)
    document.addEventListener('visibilitychange', start)
    motion.addEventListener('change', start)
    hero.addEventListener('focusin', pause)
    hero.addEventListener('focusout', start)
    return () => {
      pause()
      observer.disconnect()
      document.removeEventListener('visibilitychange', start)
      motion.removeEventListener('change', start)
      hero.removeEventListener('focusin', pause)
      hero.removeEventListener('focusout', start)
    }
  }, [index, ready, count, seconds])

  function loaded(i: number) {
    available.current.add(i)
    if (i === 0) setReady(true)
    if (ready && !available.current.has(index)) setIndex(i)
  }

  function move(direction: number) {
    for (let step = 1; step < count; step++) {
      const next = (index + direction * step + count) % count
      if (available.current.has(next)) {
        setIndex(next)
        return
      }
    }
  }
  return {
    index,
    ready,
    section,
    move,
    loaded,
    failed: (i: number) => {
      if (i === 0) setReady(true)
    },
  }
}

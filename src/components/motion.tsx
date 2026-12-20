'use client'

import { useEffect, useRef } from 'react'

// A single observer for the page. No animation library or scroll listeners.
export function HomeMotion({ ready }: { ready: boolean }) {
  const progress = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const area = document.querySelector('.home')
    if (!area) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const seen = new IntersectionObserver(
      (entries) => {
        for (const item of entries) {
          if (!item.isIntersecting) continue
          seen.unobserve(item.target)
          if (!motion.matches)
            item.target.animate(
              [
                { opacity: 0.45, transform: 'translateY(14px)' },
                { opacity: 1, transform: 'none' },
              ],
              { duration: 440, easing: 'cubic-bezier(.25,.7,.22,1)' },
            )
        }
      },
      { rootMargin: '0px 0px 40px 0px' },
    )
    area.querySelectorAll('.home-sections>section,.home-bottom').forEach((node) => {
      if (node.getBoundingClientRect().top > innerHeight) seen.observe(node)
    })

    return () => seen.disconnect()
  }, [])

  useEffect(() => {
    const bar = progress.current!
    const delay = setTimeout(() => {
      if (!bar.dataset.complete) bar.classList.add('visible')
    }, 330)
    const hide = setTimeout(() => bar.classList.remove('visible'), 5000)
    return () => {
      clearTimeout(delay)
      clearTimeout(hide)
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    // Prioritise the opening photo. Warm the remaining images only after it is decoded.
    const bar = progress.current!
    const images = Array.from(document.querySelectorAll<HTMLImageElement>('.home img'))
    const jobs = [
      document.fonts.ready,
      ...images.map((img) => {
        if (img.loading === 'lazy') img.loading = 'eager'
        return img.decode()
      }),
    ]
    let done = 0,
      disposed = false
    const advance = () => {
      if (disposed) return
      done++
      bar.style.setProperty('--progress', String(done / jobs.length))
      if (done === jobs.length) {
        bar.classList.remove('visible')
        bar.dataset.complete = 'true'
      }
    }
    jobs.forEach((job) => job.then(advance, advance))
    return () => {
      disposed = true
    }
  }, [ready])
  return <div ref={progress} aria-hidden className="load-progress" />
}

'use client'

import { useEffect } from 'react'

// Independent canvas implementation of the confetti trail and click interaction
// described at https://pro.reactbits.dev/docs/components/celebration-cursor
const paper = ['#e31238', '#ffad23', '#1388dd', '#f85b7f', '#0faa92', '#ed7514']
const maxPieces = 72
const spacing = 17

type Point = { x: number; y: number }
type Confetti = Point & {
  vx: number
  vy: number
  age: number
  life: number
  angle: number
  spin: number
  size: number
  color: string
  shape: number
}

function attachCelebration() {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return
  const ctx = context
  canvas.className = 'celebration-cursor'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.append(canvas)

  let last: Point | null = null
  let nextPaper = 0
  let frame = 0
  let previousTime = 0
  const pieces: Confetti[] = []

  const resize = () => {
    // Limit the backing store even on Retina and external 4K monitors.
    const ratio = Math.min(devicePixelRatio || 1, 1.5, 2048 / Math.max(innerWidth, innerHeight))
    canvas.width = Math.round(innerWidth * ratio)
    canvas.height = Math.round(innerHeight * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  const resetTrail = () => {
    last = null
    nextPaper = 0
  }
  const stop = () => {
    resetTrail()
    if (frame) cancelAnimationFrame(frame)
    frame = previousTime = 0
    pieces.length = 0
    ctx.clearRect(0, 0, innerWidth, innerHeight)
  }

  function draw(now: number) {
    frame = 0
    const dt = previousTime ? Math.min((now - previousTime) / 1000, 0.048) : 1 / 60
    previousTime = now
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i]
      p.age += dt
      if (p.age >= p.life || p.y > innerHeight + 18) {
        pieces.splice(i, 1)
        continue
      }

      const t = p.age / p.life
      p.angle += dt * p.spin
      p.vx *= 1 - dt * 1.9
      p.vy += (715 - p.vy * 1.75) * dt
      p.x += (p.vx + Math.sin(p.angle) * 29) * dt
      p.y += p.vy * dt
      const fold = Math.cos(p.angle * 1.3)
      ctx.save()
      ctx.globalAlpha = Math.min(1, (1 - t) * 2.2) * (0.8 + 0.2 * Math.abs(fold))
      ctx.translate(p.x, p.y)
      ctx.rotate(p.angle)
      ctx.scale(p.size, p.size * (0.2 + 0.8 * Math.abs(fold)))
      ctx.fillStyle = p.color
      if (p.shape === 0) {
        ctx.beginPath()
        ctx.arc(0, 0, 0.39, 0, Math.PI * 2)
        ctx.fill()
      } else {
        const width = p.shape === 1 ? 0.32 : 0.62
        ctx.fillRect(-width / 2, -0.5, width, 1)
      }
      ctx.restore()
    }
    if (pieces.length) frame = requestAnimationFrame(draw)
    else previousTime = 0
  }

  function toss(x: number, y: number, burst: boolean, drift = 0) {
    if (pieces.length >= maxPieces) pieces.shift()
    const angle = (Math.random() - 0.5) * (burst ? 2.52 : Math.PI)
    const power = burst ? 145 + Math.random() * 230 : 28 + Math.random() * 95
    pieces.push({
      x,
      y,
      vx: Math.sin(angle) * power + drift,
      vy: -Math.cos(angle) * power,
      age: 0,
      life: burst ? 1.02 + Math.random() * 0.5 : 0.55 + Math.random() * 0.38,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 8),
      size: (burst ? 8 : 6) + Math.random() * 5,
      color: paper[Math.floor(Math.random() * paper.length)],
      shape: Math.floor(Math.random() * 3),
    })
    if (!frame) frame = requestAnimationFrame(draw)
  }

  const allowed = (e: PointerEvent) =>
    e.isPrimary &&
    e.pointerType === 'mouse' &&
    !(
      e.target instanceof Element &&
      e.target.closest(
        'form, input, textarea, select, [contenteditable], dialog, .directions, .visitor-dock, .cookie-settings, .footer-chat',
      )
    )
  const move = (e: PointerEvent) => {
    if (e.buttons || !allowed(e)) {
      resetTrail()
      return
    }
    const x = e.clientX,
      y = e.clientY
    if (last) {
      const dx = x - last.x,
        dy = y - last.y
      const length = Math.hypot(dx, dy)
      // Bound the work for widely spaced input events and cursor jumps.
      nextPaper = Math.max(nextPaper, length - 6 * spacing)
      while (nextPaper < length) {
        const progress = nextPaper / length
        toss(last.x + progress * dx, last.y + progress * dy, false, Math.max(-65, Math.min(65, dx * 2)))
        nextPaper += spacing
      }
      nextPaper -= length
    }
    last = { x, y }
  }
  const click = (e: PointerEvent) => {
    if (e.button !== 0 || !allowed(e)) return
    for (let i = 0; i < 28; i++) toss(e.clientX, e.clientY, true)
  }
  resize()
  window.addEventListener('resize', resize, { passive: true })
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerdown', click, { passive: true })
  window.addEventListener('blur', stop)
  document.addEventListener('visibilitychange', stop)
  document.documentElement.addEventListener('pointerleave', resetTrail)
  return () => {
    stop()
    window.removeEventListener('resize', resize)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerdown', click)
    window.removeEventListener('blur', stop)
    document.removeEventListener('visibilitychange', stop)
    document.documentElement.removeEventListener('pointerleave', resetTrail)
    canvas.remove()
  }
}

export function CelebrationCursor() {
  useEffect(() => {
    const enabled = matchMedia(
      '(any-pointer:fine) and (any-hover:hover) and (prefers-reduced-motion:no-preference) and (forced-colors:none)',
    )
    let detach: ReturnType<typeof attachCelebration>
    const update = () => {
      detach?.()
      detach = enabled.matches ? attachCelebration() : undefined
    }
    update()
    enabled.addEventListener('change', update)
    return () => {
      enabled.removeEventListener('change', update)
      detach?.()
    }
  }, [])
  return null
}

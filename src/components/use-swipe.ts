import { useRef, type TouchEvent } from 'react'

// Keep vertical scroll and pinch zoom available to the browser.
export function useSwipe(move: (n: number) => void) {
  const start = useRef<[number, number] | null>(null)
  return {
    onTouchStart: (event: TouchEvent) => {
      const points = event.touches
      start.current = points.length === 1 ? [points[0].clientX, points[0].clientY] : null
    },
    onTouchCancel: () => {
      start.current = null
    },
    onTouchEnd: (event: TouchEvent) => {
      if (!start.current) return
      const point = event.changedTouches[0]
      const dx = start.current[0] - point.clientX,
        dy = start.current[1] - point.clientY
      start.current = null
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(Math.sign(dx))
    },
  }
}

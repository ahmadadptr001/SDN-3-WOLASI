'use client'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import {
  distanceBetween,
  roundPoint,
  type Stop,
  type TravelMode,
  type PathResult,
  type Point,
} from '@/lib/route'

type Status =
  | 'starting'
  | 'idle'
  | 'locating'
  | 'selecting'
  | 'loading'
  | 'ready'
  | 'near'
  | 'denied'
  | 'locate-error'
  | 'route-error'
type Planner = { state: Status; origin?: Stop; route?: PathResult; reason?: string }
export function useRoute(destination: Point) {
  const [mode, setMode] = useState<TravelMode>('driving')
  const [plan, setPlan] = useState<Planner>({ state: 'starting' })
  const request = useRef<AbortController | null>(null)
  const attempt = useRef(0)
  const selected = useRef<TravelMode>('driving')
  const saved = useRef<Partial<Record<TravelMode, PathResult>>>({})

  const locateOnEntry = useEffectEvent(() => locate())
  useEffect(() => {
    // Jalankan sekali saat halaman benar-benar tampil, termasuk pemulihan riwayat.
    let frame = 0
    const enter = () => {
      cancelAnimationFrame(frame)
      const pending = attempt.current
      frame = requestAnimationFrame(() => {
        if (pending === attempt.current) locateOnEntry()
      })
    }
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) enter()
    }
    const clear = () => {
      cancelAnimationFrame(frame)
      attempt.current++
      request.current?.abort()
      saved.current = {}
    }
    const hide = () => {
      clear()
      setPlan({ state: 'idle' })
    }
    enter()
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', restore)
    return () => {
      clear()
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', restore)
    }
  }, [])
  function reset() {
    attempt.current++
    request.current?.abort()
    saved.current = {}
    setPlan({ state: 'idle' })
  }
  async function calculate(origin: Stop, method: TravelMode) {
    request.current?.abort()
    if (distanceBetween(origin, destination) < 30) {
      setPlan({ state: 'near', origin })
      return
    }
    const known = saved.current[method]
    if (known) {
      setPlan({ state: 'ready', origin, route: known })
      return
    }
    const controller = new AbortController()
    request.current = controller
    setPlan({ state: 'loading', origin })
    const timeout = setTimeout(() => controller.abort('timeout'), 18000)
    try {
      const res = await fetch('/api/rute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...roundPoint(origin), mode: method }),
        cache: 'no-store',
        signal: controller.signal,
      })
      const data = await res.json()
      if (controller.signal.aborted) return
      if (!res.ok || !data.points?.length) {
        setPlan({
          state: 'route-error',
          origin,
          reason: data.message || 'Rute belum tersedia. Coba titik awal lain.',
        })
        return
      }
      saved.current[method] = data
      setPlan({ state: 'ready', route: data, origin })
    } catch {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') return
      setPlan({ state: 'route-error', origin, reason: 'Rute belum termuat. Periksa koneksi atau coba lagi.' })
    } finally {
      clearTimeout(timeout)
    }
  }
  function setOrigin(point: Point, accuracy?: number) {
    reset()
    const origin: Stop = { ...roundPoint(point), accuracy, source: accuracy === undefined ? 'manual' : 'gps' }
    void calculate(origin, selected.current)
  }
  function locate() {
    reset()
    if (!window.isSecureContext || !navigator.geolocation) {
      setPlan({
        state: 'locate-error',
        reason: !window.isSecureContext
          ? 'Lokasi perangkat memerlukan HTTPS. Pilih titik awal di peta.'
          : 'Peramban belum mendukung lokasi. Pilih titik awal di peta.',
      })
      return
    }
    const id = attempt.current
    setPlan({ state: 'locating' })
    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (attempt.current !== id) return
          setOrigin(position.coords, position.coords.accuracy)
        },
        (error) => {
          if (attempt.current !== id) return
          if (error.code === 1)
            setPlan({
              state: 'denied',
              reason:
                'Izin lokasi ditolak. Izinkan lokasi di pengaturan situs atau pilih titik awal di peta.',
            })
          else
            setPlan({
              state: 'locate-error',
              reason:
                error.code === 3
                  ? 'Pencarian lokasi terlalu lama. Coba lagi atau pilih titik di peta.'
                  : 'Lokasi belum ditemukan. Aktifkan GPS atau pilih titik di peta.',
            })
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 12500 },
      )
    } catch {
      setPlan({ state: 'locate-error', reason: 'Peramban tidak memberikan lokasi. Pilih titik di peta.' })
    }
  }
  function choose(next: TravelMode) {
    if (next === mode) return
    selected.current = next
    setMode(next)
    if (plan.origin) void calculate(plan.origin, next)
  }
  function select() {
    reset()
    setPlan({ state: 'selecting' })
  }
  function retry() {
    if (plan.origin) void calculate(plan.origin, mode)
    else locate()
  }
  return { mode, plan, choose, reset, locate, select, retry, setOrigin }
}

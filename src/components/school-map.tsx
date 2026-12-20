'use client'

import { useEffect, useRef, useState } from 'react'
import { useEffectEvent, useImperativeHandle, type Ref } from 'react'
import {
  formatTime,
  formatDistance,
  significantGap,
  type Point,
  type Stop,
  type PathResult,
  type TravelMode,
} from '@/lib/route'
import {
  Route,
  Crosshair,
  X,
  Check,
  LocateFixed,
  MapPinned,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
} from 'lucide-react'
import type { Map as LeafletMap } from 'leaflet'
import type { School } from '@/lib/schema'
import { photo, locationUrl } from '@/lib/format'

const zoom = 13

type RouteDisplay = { origin?: Stop; route?: PathResult; selecting: boolean; mode: TravelMode }
type MapProps = { ref: Ref<() => void> } & Pick<School, 'name' | 'latitude' | 'longitude' | 'logo'> &
  RouteDisplay & { onSelect: (point: Point) => void; cancel: () => void }
export function SchoolMap({
  ref,
  name,
  latitude,
  longitude,
  logo,
  origin,
  route,
  selecting,
  mode,
  onSelect,
  cancel,
}: MapProps) {
  const plot = useRef<((data: RouteDisplay) => void) | null>(null)
  const showTripPopup = useRef<(() => void) | null>(null)
  useImperativeHandle(ref, () => () => {
    frameRoute.current?.()
    showTripPopup.current?.()
  })
  const frameRoute = useRef<(() => void) | null>(null)
  const selectOnMap = useEffectEvent((latitude: number, longitude: number) => {
    if (selecting) onSelect({ latitude, longitude })
  })
  const firstDraw = useEffectEvent(() => plot.current?.({ origin, route, selecting, mode }))
  useEffect(() => {
    plot.current?.({ origin, route, selecting, mode })
  }, [origin, route, selecting, mode])
  const container = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const activeMap = useRef<LeafletMap | null>(null)
  const center = useRef<(() => void) | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const [allowExpand, setAllowExpand] = useState(false)

  useEffect(() => {
    const node = container.current
    const scene = frame.current
    if (!node || !scene) return
    let disposed = false
    let observer: ResizeObserver | undefined
    const signal = new AbortController()
    const timeout = window.setTimeout(() => {
      if (!disposed) setStatus('error')
    }, 10500)
    const showError = () => {
      clearTimeout(timeout)
      if (!disposed) setStatus('error')
    }

    async function mount() {
      const L = await import('leaflet')
      if (disposed || !node || !scene) return
      const reduce = matchMedia('(prefers-reduced-motion: reduce)')
      const map = L.map(node, {
        zoomControl: false,
        zoomSnap: 0.25,
        attributionControl: false,
        scrollWheelZoom: false,
        minZoom: 3,
        maxZoom: 19,
        zoomAnimation: !reduce.matches,
        fadeAnimation: !reduce.matches,
      })
      activeMap.current = map
      const target = L.latLng(latitude, longitude)
      const card = scene.parentElement?.querySelector('.route-card')
      // Centre the school in the visible space beside the route panel.
      const place = () => {
        map.invalidateSize({ pan: false })
        const panel = card?.getBoundingClientRect()
        const bounds = node.getBoundingClientRect()
        const overlap = panel && panel.top < bounds.bottom && document.fullscreenElement !== scene
        const offset = overlap ? Math.max(0, (panel.right - bounds.left) / 2 - 20) : 0
        const destination = map.unproject(map.project(target, zoom).subtract([offset, 0]), zoom)
        map.setView(destination, zoom, { animate: false })
      }
      center.current = place
      place()
      observer = new ResizeObserver(() => frameRoute.current?.() ?? undefined)
      observer.observe(node)
      const toggleFull = () => {
        setFullscreen(document.fullscreenElement === scene)
        frameRoute.current?.()
      }
      setAllowExpand(Boolean(document.fullscreenEnabled && scene.requestFullscreen))
      document.addEventListener('fullscreenchange', toggleFull, { signal: signal.signal })
      const credit = L.control.attribution({ position: 'bottomright', prefix: false }).addTo(map)
      credit.addAttribution(
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      )
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        keepBuffer: 2,
        updateWhenIdle: true,
      })
      let hasMap = false
      tiles.on('tileload', () => {
        if (hasMap || disposed) return
        hasMap = true
        clearTimeout(timeout)
        setStatus('ready')
      })
      tiles.on('load', () => {
        if (!hasMap) showError()
      })
      tiles.addTo(map)
      const label = document.createElement('span')
      label.className = 'pin-label'
      label.textContent = name
      const icon = L.divIcon({
        html: label,
        className: 'school-pin',
        iconSize: [48, 55],
        iconAnchor: [24, 52],
      })
      const schoolPin = L.marker(target, {
        icon,
        interactive: false,
        keyboard: false,
        title: name,
        zIndexOffset: 50,
      }).addTo(map)
      schoolPin.getElement()?.style.setProperty('--school-logo', 'url("' + photo(logo || 'tut-wuri') + '")')
      const pathLayer = L.layerGroup().addTo(map)
      map.on('click', (event) => selectOnMap(event.latlng.lat, event.latlng.lng))
      plot.current = ({ origin, route, selecting, mode }) => {
        showTripPopup.current = null
        map.closePopup()
        pathLayer.clearLayers()
        frameRoute.current = place
        if (selecting) return
        if (!origin) {
          place()
          return
        }
        const from = L.latLng(origin.latitude, origin.longitude)
        const bounds = L.latLngBounds([from, target])
        const fit = () => {
          map.invalidateSize({ pan: false })
          const panel = card?.getBoundingClientRect(),
            rect = node.getBoundingClientRect()
          const overlap = panel && panel.top < rect.bottom - 1 && document.fullscreenElement !== scene
          const left = overlap ? Math.max(0, panel.right - rect.left) : 0
          const small = rect.width < 570
          const horiz = small
            ? Math.min(92, rect.width * 0.25)
            : left
              ? Math.min(120, Math.max(40, (rect.width - left) * 0.16))
              : 110
          map.fitBounds(bounds, {
            paddingTopLeft: [left + horiz, small ? 70 : 106],
            paddingBottomRight: [small ? 92 : horiz + 54, small ? 54 : 92],
            maxZoom: 16,
            animate: false,
          })
        }
        let showTrip: (() => void) | undefined
        if (route) {
          const points = route.points
          const line = L.polyline(points, {
            className: 'journey-road',
            color: mode === 'walking' ? '#08735f' : '#1e63d6',
            weight: 6,
            opacity: 0.98,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
            smoothFactor: 0.7,
          })
          L.polyline(points, {
            color: '#fff',
            weight: 10,
            opacity: 0.95,
            interactive: false,
            smoothFactor: 0.7,
          }).addTo(pathLayer)
          line.addTo(pathLayer)
          bounds.extend(line.getBounds())
          const details = document.createElement('div')
          details.className = 'route-popup-info'
          details.setAttribute('role', 'status')
          const kind = mode === 'two-wheeler' ? 'Motor' : mode === 'walking' ? 'Jalan kaki' : 'Mobil'
          const numbers = document.createElement('strong')
          numbers.textContent = formatTime(route.duration) + ' · ' + formatDistance(route.distance)
          details.append(numbers)
          // Perlebar area sentuh pada rute tanpa menebalkan garisnya.
          const hit = L.polyline(points, {
            className: 'journey-hit',
            color: 'transparent',
            weight: 24,
            opacity: 0,
            interactive: true,
            bubblingMouseEvents: false,
            smoothFactor: 0.7,
          }).addTo(pathLayer)
          hit.bindPopup(details, {
            className: 'journey-popup',
            closeButton: true,
            autoPan: false,
            offset: [0, -5],
            minWidth: 126,
            maxWidth: 220,
          })
          const element = hit.getElement()
          if (element) {
            element.setAttribute('tabindex', '0')
            element.setAttribute('role', 'button')
            element.setAttribute('aria-label', 'Rincian rute ' + kind + ', ' + numbers.textContent)
            element.addEventListener('keydown', (e) => {
              if (e instanceof KeyboardEvent && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault()
                if (hit.isPopupOpen()) hit.closePopup()
                else hit.openPopup(line.getCenter())
              }
            })
          }
          showTrip = () => hit.openPopup(line.getCenter())
          showTripPopup.current = showTrip
          hit.on('popupopen', (event) => {
            const close = event.popup.getElement()?.querySelector('a.leaflet-popup-close-button')
            close?.setAttribute('aria-label', 'Tutup rincian rute')
            close?.setAttribute('title', 'Tutup rincian rute')
          })
          function connector(start: typeof from, end: [number, number], gap: number) {
            if (gap < 8) return
            L.polyline([start, end], {
              className: 'journey-gap',
              weight: 3,
              color: '#52627a',
              dashArray: '4 7',
              lineCap: 'round',
              interactive: false,
            }).addTo(pathLayer)
            if (gap > significantGap)
              L.circleMarker(end, {
                radius: 5,
                color: 'white',
                fillColor: '#465771',
                fillOpacity: 1,
                weight: 2,
                interactive: false,
              }).addTo(pathLayer)
          }
          connector(from, points[0], route.startGap)
          connector(target, points[points.length - 1], route.endGap)
        }
        const startIcon = L.divIcon({
          className: 'journey-origin',
          html: '',
          iconSize: [19, 19],
          iconAnchor: [9.5, 9.5],
        })
        L.marker(from, {
          icon: startIcon,
          title: origin.source === 'gps' ? 'Lokasi saya' : 'Titik awal',
          interactive: false,
          keyboard: false,
        }).addTo(pathLayer)
        frameRoute.current = fit
        fit()
        showTrip?.()
      }
      firstDraw()
    }
    mount().catch(showError)
    return () => {
      disposed = true
      signal.abort()
      clearTimeout(timeout)
      observer?.disconnect()
      activeMap.current?.remove()
      activeMap.current = null
      center.current = null
      showTripPopup.current = null
      plot.current = null
      frameRoute.current = null
    }
  }, [latitude, longitude, name, retry, logo])

  function changeZoom(delta: number) {
    const map = activeMap.current
    if (!map) return
    if (selecting || origin) map.setZoom(map.getZoom() + delta)
    else map.setZoomAround([latitude, longitude], map.getZoom() + delta)
  }
  async function toggle() {
    if (document.fullscreenElement === frame.current) await document.exitFullscreen()
    else await frame.current?.requestFullscreen()
  }

  return (
    <div
      ref={frame}
      className={'map-frame' + (selecting ? ' choosing' : '') + (origin ? ' showing-route' : '')}
      data-map-status={status}
    >
      <div ref={container} className="school-map" role="region" aria-label={'Peta lokasi ' + name} />
      {status === 'ready' && selecting && (
        <>
          <div className="map-cross" aria-hidden>
            <Crosshair size={30} />
          </div>
          <div className="map-pick-group">
            <p>Ketuk peta atau geser ke titik awal</p>
            <div>
              <button
                className="choose-center"
                type="button"
                onClick={() => {
                  const map = activeMap.current
                  const marker = frame.current?.querySelector('.map-cross')?.getBoundingClientRect()
                  const bounds = container.current?.getBoundingClientRect()
                  const c =
                    map && marker && bounds
                      ? map.containerPointToLatLng([
                          marker.left + marker.width / 2 - bounds.left,
                          marker.top + marker.height / 2 - bounds.top,
                        ])
                      : map?.getCenter()
                  if (c) onSelect({ latitude: c.lat, longitude: c.lng })
                }}
              >
                <Check size={16} />
                Pakai titik tengah
              </button>
              <button aria-label="Batal memilih lokasi" type="button" onClick={cancel}>
                <X size={17} />
              </button>
            </div>
          </div>
        </>
      )}
      {status === 'ready' && (
        <div className="map-control-pad" role="group" aria-label="Kontrol peta">
          {allowExpand && (
            <button
              type="button"
              onClick={() => toggle().catch(() => setAllowExpand(false))}
              aria-label={fullscreen ? 'Tutup layar penuh' : 'Peta layar penuh'}
              title={fullscreen ? 'Tutup layar penuh' : 'Peta layar penuh'}
            >
              {fullscreen ? <Minimize2 /> : <Maximize2 />}
            </button>
          )}
          {origin && (
            <button
              type="button"
              title="Lihat seluruh rute"
              aria-label="Lihat seluruh rute"
              onClick={() => {
                frameRoute.current?.()
                showTripPopup.current?.()
              }}
            >
              <Route />
            </button>
          )}
          <button
            type="button"
            aria-label="Pusatkan ke sekolah"
            title="Pusatkan ke sekolah"
            onClick={() => center.current?.()}
          >
            <LocateFixed />
          </button>
          <div>
            <button type="button" aria-label="Perbesar peta" title="Perbesar" onClick={() => changeZoom(1)}>
              <Plus />
            </button>
            <button type="button" aria-label="Perkecil peta" title="Perkecil" onClick={() => changeZoom(-1)}>
              <Minus />
            </button>
          </div>
        </div>
      )}
      {status !== 'ready' && (
        <div className="map-state" role="status">
          <MapPinned size={29} />
          {status === 'loading' ? (
            <span>Memuat peta…</span>
          ) : (
            <>
              <p>Peta belum bisa dimuat.</p>
              {route && (
                <strong>
                  {formatTime(route.duration)} · {formatDistance(route.distance)}
                </strong>
              )}
              <button
                className="more"
                type="button"
                onClick={() => {
                  setStatus('loading')
                  setRetry((v) => v + 1)
                }}
              >
                <RefreshCw size={16} />
                Coba lagi
              </button>
              <a
                href={locationUrl({ latitude, longitude })}
                target="_blank"
                rel="noreferrer"
                className="more"
              >
                Lihat di Google Maps
              </a>
            </>
          )}
        </div>
      )}
    </div>
  )
}

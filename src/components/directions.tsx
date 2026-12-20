'use client'

import { useEffect, useRef, useState } from 'react'
import Link from '@/components/site-link'
import { SchoolMap } from './school-map'
import { useRoute } from './use-route'
import { formatDistance, significantGap } from '@/lib/route'
import {
  ChevronLeft,
  Crosshair,
  LocateFixed,
  RefreshCw,
  LoaderCircle,
  MapPinned,
  X,
  Phone,
  CarFront,
  Check,
  Copy,
  ExternalLink,
  Footprints,
  MapPin,
  Motorbike,
  Navigation,
} from 'lucide-react'
import { directionUrl, locationUrl, tel } from '@/lib/format'
import type { School } from '@/lib/schema'

const modes = [
  { id: 'driving', label: 'Mobil', Icon: CarFront },
  { id: 'two-wheeler', label: 'Motor', Icon: Motorbike },
  { id: 'walking', label: 'Jalan kaki', Icon: Footprints },
] as const

export function Directions({
  name,
  address,
  latitude,
  longitude,
  phone,
  logo,
}: Pick<School, 'name' | 'address' | 'latitude' | 'longitude' | 'phone' | 'logo'>) {
  const showRoute = useRef<(() => void) | null>(null)
  const {
    mode,
    plan,
    choose,
    reset: clear,
    locate,
    select,
    retry,
    setOrigin,
  } = useRoute({ latitude, longitude })
  const { origin, route, state: status, reason } = plan
  const selecting = status === 'selecting'
  const modeInfo = modes.find((m) => m.id === mode)!
  const hasGap = route && (route.startGap > significantGap || route.endGap > significantGap)
  const focusMap = () => {
    const frame = document.querySelector<HTMLElement>('.map-frame')
    if (frame && matchMedia('(max-width: 820px)').matches)
      frame.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
  }
  function pick() {
    select()
    focusMap()
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>('.choose-center')?.focus({ preventScroll: true }),
    )
  }
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const reset = useRef<number | undefined>(undefined)
  const addressRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => () => clearTimeout(reset.current), [])

  async function copy() {
    window.clearTimeout(reset.current)
    try {
      await navigator.clipboard.writeText(address)
      setState('copied')
    } catch {
      const selection = window.getSelection()
      if (addressRef.current) selection?.selectAllChildren(addressRef.current)
      setState('manual')
    }
    reset.current = window.setTimeout(() => setState('idle'), 3100)
  }
  return (
    <section className="directions" aria-labelledby="directions-title" data-route-state={status}>
      <div className="wrap map-layout">
        <div className="route-card">
          <Link href="/kontak" className="route-back">
            <ChevronLeft size={16} /> Kontak sekolah
          </Link>
          <h1 id="directions-title">Petunjuk Arah</h1>
          <div className="route-destination">
            <MapPin size={22} aria-hidden />
            <div>
              <h2>{name}</h2>
              <p ref={addressRef}>{address}</p>
              <button className="copy-address" type="button" onClick={copy}>
                {state === 'copied' ? <Check size={15} /> : <Copy size={15} />}
                <span aria-live="polite">
                  {state === 'idle'
                    ? 'Salin alamat'
                    : state === 'copied'
                      ? 'Alamat disalin'
                      : 'Salin teks yang dipilih'}
                </span>
              </button>
            </div>
          </div>
          <fieldset className="transport">
            <legend>Pilih cara perjalanan</legend>
            <div>
              {modes.map(({ id, label, Icon }) => (
                <label key={id}>
                  <input
                    type="radio"
                    className="sr-only"
                    name="transport"
                    value={id}
                    checked={mode === id}
                    onChange={() => choose(id)}
                  />
                  <span>
                    <Icon size={23} aria-hidden />
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="route-origin">
            {!origin && !selecting && status !== 'starting' && status !== 'locating' && (
              <>
                <button type="button" className="btn primary use-location" onClick={locate}>
                  <LocateFixed size={19} /> {status === 'idle' ? 'Gunakan lokasi saya' : 'Coba lokasi lagi'}
                </button>
                <button type="button" className="choose-point" onClick={pick}>
                  <MapPinned size={16} />
                  Pilih titik awal di peta
                </button>
              </>
            )}
            {(status === 'starting' || status === 'locating') && (
              <div className="locating">
                <LoaderCircle className="route-spinner" size={20} />
                Mencari lokasi Anda…
                {status === 'locating' && (
                  <button onClick={clear} aria-label="Batalkan pencarian lokasi">
                    <X size={17} />
                  </button>
                )}
              </div>
            )}
            {selecting && (
              <div className="locating">
                <Crosshair size={20} />
                Pilih lokasi awal di peta
                <button onClick={clear} aria-label="Batalkan pilihan titik">
                  <X size={17} />
                </button>
              </div>
            )}
            {origin && (
              <div className="origin-selected">
                <i aria-hidden />
                <div>
                  <strong>{origin.source === 'gps' ? 'Lokasi saya' : 'Titik awal pilihan'}</strong>
                  <small>
                    {origin.accuracy != null
                      ? 'Akurasi sekitar ' + formatDistance(origin.accuracy)
                      : origin.latitude + ', ' + origin.longitude}
                  </small>
                </div>
                <button
                  type="button"
                  onClick={origin.source === 'gps' ? locate : pick}
                  title="Perbarui titik awal"
                  aria-label="Perbarui titik awal"
                >
                  <RefreshCw size={16} />
                </button>
                <button type="button" onClick={clear} title="Hapus titik awal" aria-label="Hapus titik awal">
                  <X size={18} />
                </button>
              </div>
            )}
            <div className="trip-response" role="status" aria-live="polite" aria-atomic="true">
              {status === 'loading' && (
                <div className="locating">
                  <LoaderCircle className="route-spinner" size={18} />
                  Menghitung rute {modeInfo.label.toLowerCase()}…
                </div>
              )}
              {status === 'near' && (
                <p className="trip-hint">Titik awal sudah berada di sekitar pin sekolah.</p>
              )}
              {reason && (
                <p className="trip-warning">
                  {reason} {status === 'route-error' && <button onClick={retry}>Hitung ulang</button>}
                </p>
              )}
              {hasGap && (
                <div className="trip-warning">
                  {route.startGap > significantGap && <>Titik awal berada di luar jalur. </>}
                  {route.endGap > significantGap && <>Akses terakhir menuju sekolah belum terpetakan. </>}
                  Bagian putus-putus tidak termasuk estimasi.{' '}
                  <a href={tel(phone)}>
                    <Phone size={12} />
                    Konfirmasi akses
                  </a>
                </div>
              )}
            </div>
            {origin && (
              <div className="origin-tools">
                <button type="button" className="choose-point" onClick={pick}>
                  <MapPinned size={15} />
                  Ubah titik awal
                </button>
                {route && (
                  <button
                    type="button"
                    className="choose-point show-route-phone"
                    onClick={() => {
                      showRoute.current?.()
                      focusMap()
                    }}
                  >
                    Lihat rute
                  </button>
                )}
              </div>
            )}
            {!origin && <p className="trip-hint">Sekolah tidak menyimpan lokasi Anda.</p>}
          </div>
          <a
            className="btn secondary directions-open"
            target="_blank"
            rel="noopener noreferrer"
            href={directionUrl({ latitude, longitude }, mode, origin)}
          >
            <Navigation size={19} aria-hidden />
            Buka Google Maps<span className="sr-only"> di tab baru</span>
          </a>
          <p className="route-note">
            Titik lokasi{' '}
            <a href={locationUrl({ latitude, longitude })} target="_blank" rel="noopener noreferrer">
              {latitude}, {longitude}
              <ExternalLink size={13} />
            </a>
          </p>
        </div>
      </div>
      <SchoolMap
        ref={showRoute}
        name={name}
        latitude={latitude}
        longitude={longitude}
        logo={logo}
        route={route}
        origin={origin}
        selecting={selecting}
        onSelect={setOrigin}
        cancel={clear}
        mode={mode}
      />
    </section>
  )
}

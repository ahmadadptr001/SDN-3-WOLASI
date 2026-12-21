import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Check, Minus, Move, Plus, RotateCcw, RotateCw, X } from 'lucide-react'
import {
  adjust,
  drawCrop,
  facilityRatio,
  frame,
  initialCrop,
  rotate,
  type Crop,
  type PhotoTarget,
} from '@/lib/dashboard/crop'
import { Busy } from './common'
import styles from './photo-editor.module.css'

const ratios = [
  ['Asli', 0],
  ['1:1', 1],
  ['4:5', 4 / 5],
  ['4:3', 4 / 3],
  ['16:9', 16 / 9],
] as const
const facilityRatios = [['Kartu', facilityRatio], ...ratios] as const
const titles = { guru: 'Atur foto guru', fasilitas: 'Atur foto fasilitas', galeri: 'Atur gambar' }

export type Selection = { source: File | string; crop: Crop }
type Props = {
  selection: Selection
  target: PhotoTarget
  onApply: (file: File, selection: Selection) => void
  onCancel: () => void
}

async function exportImage(image: HTMLImageElement, { source, crop }: Selection, teacher: boolean) {
  const canvas = document.createElement('canvas')
  drawCrop(canvas, image, crop, teacher ? 960 : 2200)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.94))
  if (!blob || blob.size > 4194304) throw Error()
  const base =
    typeof source === 'string' ? (teacher ? 'Foto guru' : 'Gambar') : source.name.replace(/\.[^.]+$/, '')
  return new File([blob], base + (blob.type === 'image/webp' ? '.webp' : '.png'), { type: blob.type })
}

export function PhotoCropper({ selection, target, onApply, onCancel }: Props) {
  const teacher = target === 'guru'
  const options = target === 'fasilitas' ? facilityRatios : ratios
  const id = useId()
  const modal = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null)
  const [image, setImage] = useState<HTMLImageElement>()
  const [crop, setCrop] = useState(selection.crop)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const { source } = selection
  useEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    const picture = new window.Image()
    let active = true
    const url = typeof source === 'string' ? source : URL.createObjectURL(source)
    picture.onload = () => {
      if (!active) return
      if (picture.naturalWidth * picture.naturalHeight > 35_000_000) {
        setError('Resolusi terlalu besar. Gunakan gambar hingga 35 megapiksel.')
      } else {
        setImage(picture)
      }
    }
    picture.onerror = () => {
      if (active) setError('Gambar tidak dapat dibaca. Periksa berkas atau pilih gambar lain.')
    }
    queueMicrotask(() => {
      if (active) picture.src = url
    })
    return () => {
      active = false
      dialog.close()
      if (typeof source !== 'string') URL.revokeObjectURL(url)
    }
  }, [source])
  useEffect(() => {
    if (!image || !canvas.current) return
    const raf = requestAnimationFrame(() => {
      if (canvas.current) drawCrop(canvas.current, image, crop, 900)
    })
    return () => cancelAnimationFrame(raf)
  }, [image, crop])

  function move(dx: number, dy: number) {
    if (image && !saving) setCrop((prev) => adjust(image, prev, {}, dx, dy))
  }
  function drag(event: PointerEvent<HTMLCanvasElement>) {
    const p = pointer.current
    if (!p || p.id !== event.pointerId) return
    const box = event.currentTarget.getBoundingClientRect()
    move((event.clientX - p.x) / box.width, (event.clientY - p.y) / box.height)
    p.x = event.clientX
    p.y = event.clientY
  }
  function keys(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = event.shiftKey ? 0.1 : 0.02
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    if (!Object.hasOwn(delta, event.key)) return
    event.preventDefault()
    move(...delta[event.key])
  }
  function zoom(value: number) {
    if (image) setCrop((prev) => adjust(image, prev, { zoom: value }))
  }
  async function apply() {
    if (!image || saving) return
    setSaving(true)
    setError('')
    try {
      const next = { source, crop }
      const file = await exportImage(image, next, teacher)
      onApply(file, next)
    } catch {
      setError('Foto gagal diproses. Perkecil ukuran berkas atau pilih foto lain.')
      setSaving(false)
    }
  }
  const area = image && frame(image, crop)
  const ratio = area?.ratio || 1
  const canPan = area && (area.width - area.w > 0.01 || area.height - area.h > 0.01)
  return (
    <dialog
      ref={modal}
      className={'dash-picker ' + styles.modal}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault()
        if (!saving) onCancel()
      }}
      onClick={(event) => {
        if (event.target === modal.current && !saving) onCancel()
      }}
    >
      <div className={styles.body}>
        <header className={styles.heading}>
          <h2 id={id}>{titles[target]}</h2>
          <button
            type="button"
            className="dash-icon"
            aria-label="Tutup editor foto"
            onClick={onCancel}
            disabled={saving}
          >
            <X size={20} />
          </button>
        </header>
        {image ? (
          <>
            <p id={id + '-hint'} className={styles.hint}>
              <Move size={15} />{' '}
              {!canPan
                ? 'Perbesar foto untuk menggeser bagian yang ingin ditampilkan.'
                : 'Geser foto atau gunakan tombol panah untuk mengatur posisi.'}
            </p>
            <div className={styles.stage}>
              <div
                className={styles.frame}
                style={{ aspectRatio: ratio, width: 'min(100%, calc(var(--frame-height) * ' + ratio + '))' }}
              >
                <canvas
                  ref={canvas}
                  tabIndex={0}
                  role="img"
                  aria-label="Pratinjau potongan foto"
                  aria-describedby={id + '-hint'}
                  onPointerDown={(event) => {
                    if (saving || !event.isPrimary || event.button !== 0) return
                    event.currentTarget.setPointerCapture(event.pointerId)
                    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
                  }}
                  onPointerMove={drag}
                  onLostPointerCapture={() => {
                    pointer.current = null
                  }}
                  onKeyDown={keys}
                />
              </div>
            </div>
            <fieldset className={styles.tools} disabled={saving}>
              {!teacher && (
                <div className={styles.ratios} role="group" aria-label="Rasio gambar">
                  {options.map(([label, value]) => (
                    <button
                      type="button"
                      key={label}
                      aria-pressed={crop.ratio === value}
                      onClick={() => setCrop(adjust(image, crop, { ratio: value }))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <div className={styles.zoom}>
                <button
                  type="button"
                  className="dash-icon"
                  aria-label="Perkecil"
                  disabled={crop.zoom === 100}
                  onClick={() => zoom(crop.zoom - 10)}
                >
                  <Minus size={18} />
                </button>
                <input
                  type="range"
                  min={100}
                  max={400}
                  value={crop.zoom}
                  aria-label="Perbesaran foto"
                  aria-valuetext={crop.zoom + '%'}
                  onChange={(e) => zoom(e.target.valueAsNumber)}
                />
                <button
                  type="button"
                  className="dash-icon"
                  aria-label="Perbesar"
                  disabled={crop.zoom === 400}
                  onClick={() => zoom(crop.zoom + 10)}
                >
                  <Plus size={18} />
                </button>
                <output>{crop.zoom}%</output>
              </div>
              <div className={styles.adjust}>
                <button type="button" className="dash-inline" onClick={() => setCrop(rotate(image, crop))}>
                  <RotateCw size={16} /> Putar 90°
                </button>
                <button type="button" className="dash-inline" onClick={() => setCrop(initialCrop(target))}>
                  <RotateCcw size={16} /> Atur ulang
                </button>
              </div>
            </fieldset>
          </>
        ) : (
          !error && (
            <div role="status" className={styles.stage}>
              <Busy /> Memuat foto…
            </div>
          )
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className="dash-btn" onClick={onCancel} disabled={saving}>
            Batal
          </button>
          <button type="button" className="dash-btn dash-primary" onClick={apply} disabled={!image || saving}>
            {saving ? <Busy /> : <Check size={17} />}{' '}
            {saving ? 'Memproses…' : teacher ? 'Gunakan foto' : 'Gunakan gambar'}
          </button>
        </div>
      </div>
    </dialog>
  )
}

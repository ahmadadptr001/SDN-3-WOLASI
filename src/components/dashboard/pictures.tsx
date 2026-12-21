'use client'
import { useRef, useState, type ChangeEvent } from 'react'
import { ArrowDown, ArrowUp, Check, Images, Search, Trash2, Upload, X } from 'lucide-react'
import Image from './media-sources'
import { PhotoField } from './photo-field'
import type { Picture } from '@/lib/dashboard/catalog'
import { photo } from '@/lib/format'
import { send, type Outcome } from './request'
import { Busy, Feedback } from './common'

type UploadProps = { success: (picture: Picture) => void; onBusy: (busy: boolean) => void }
function UploadImage({ success, onBusy }: UploadProps) {
  const upload = useRef<HTMLInputElement>(null)
  const [waiting, setWaiting] = useState(false)
  const [result, setResult] = useState<Outcome>()
  async function process(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || waiting) return
    if (file.size > 4194304) {
      setResult({ ok: false, message: 'Ukuran gambar harus di bawah 4 MB.', status: 413 })
      return
    }
    setWaiting(true)
    onBusy(true)
    setResult(undefined)
    const form = new FormData()
    form.set('image', file)
    const response = await send('/api/dashboard/upload', form)
    onBusy(false)
    setWaiting(false)
    if (!response.ok || !response.picture) {
      setResult(response)
      return
    }
    success(response.picture)
  }
  return (
    <div className="dash-upload">
      <input
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        aria-label="Pilih berkas gambar"
        ref={upload}
        onChange={process}
      />
      <button type="button" className="dash-btn" onClick={() => upload.current?.click()} disabled={waiting}>
        {waiting ? <Busy /> : <Upload size={16} />}
        {waiting ? 'Mengunggah…' : 'Unggah gambar'}
      </button>
      <Feedback outcome={result} />
    </div>
  )
}
type Props = {
  name: string
  label: string
  hint?: string
  optional?: boolean
  editor?: {
    target: 'guru' | 'fasilitas'
    preview: string
    onFile: (file: File | null, fromLibrary?: boolean) => void
  }
  multiple: boolean
  selected: string[]
  pictures: Picture[]
  onChange: (items: string[]) => void
  onUpload: (item: Picture) => void
  onBusy: (busy: boolean) => void
}
export function PictureField({
  name,
  label,
  hint,
  optional,
  multiple,
  editor,
  selected,
  pictures,
  onChange,
  onUpload,
  onBusy,
}: Props) {
  const modal = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [target, setTarget] = useState<number>(-1)
  const [count, setCount] = useState(24)
  function choose(index: number) {
    setQuery('')
    setCount(24)
    setTarget(index)
    modal.current?.showModal()
  }
  function select(id: string, index = target) {
    editor?.onFile(null)
    const next = [...selected]
    if (index === -1 && multiple) next.push(id)
    else next[Math.max(index, 0)] = id
    onChange(next)
    modal.current?.close()
  }
  function move(i: number, step: number) {
    const next = [...selected]
    ;[next[i], next[i + step]] = [next[i + step], next[i]]
    onChange(next)
  }
  const visible = pictures.filter((item) =>
    [item.title, item.category, item.alt].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <div className="dash-field dash-picture-field" id={'field-' + name}>
      <div className="dash-label">
        {label}
        {optional && <span> (opsional)</span>}
      </div>
      {hint && <small>{hint}</small>}
      {editor ? (
        <PhotoField
          key={selected[0] || 'new'}
          target={editor.target}
          image={selected[0] || ''}
          title={
            editor.preview ? label + ' baru' : pictures.find((p) => p.image === selected[0])?.title || label
          }
          preview={editor.preview}
          onFile={editor.onFile}
          onLibrary={() => choose(0)}
          onRemove={
            optional
              ? () => {
                  editor.onFile(null)
                  onChange([])
                }
              : undefined
          }
        />
      ) : (
        <>
          <div className="dash-pictures">
            {selected.map((id, i) => {
              const item = pictures.find((p) => p.image === id)
              return (
                <div key={id} className={'dash-picture ' + (multiple ? 'slide' : name)}>
                  <button
                    type="button"
                    className="picture-thumb"
                    onClick={() => choose(i)}
                    aria-label={'Ubah ' + (item?.title || label)}
                  >
                    <Image src={photo(id)} alt={item?.alt || label} width={300} height={186} />
                  </button>
                  <div className="picture-name">
                    {multiple && <small>Foto {i + 1}</small>}
                    <strong>{item?.title || label}</strong>
                    <button type="button" onClick={() => choose(i)} className="dash-inline">
                      Ganti gambar
                    </button>
                  </div>
                  <div className="picture-actions">
                    {multiple && (
                      <>
                        <button
                          type="button"
                          className="dash-icon"
                          aria-label={'Naikkan foto ' + (i + 1)}
                          disabled={i === 0}
                          onClick={() => move(i, -1)}
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          type="button"
                          className="dash-icon"
                          aria-label={'Turunkan foto ' + (i + 1)}
                          disabled={i === selected.length - 1}
                          onClick={() => move(i, 1)}
                        >
                          <ArrowDown size={16} />
                        </button>
                      </>
                    )}
                    {(optional || (multiple && selected.length > 1)) && (
                      <button
                        type="button"
                        className="dash-icon"
                        aria-label={'Lepas ' + (item?.title || label)}
                        onClick={() => onChange(selected.filter((file) => file !== id))}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          {(!multiple || selected.length < 6) && (
            <div className="dash-pick-actions">
              {(multiple || !selected.length) && (
                <button type="button" className="dash-btn" onClick={() => choose(-1)}>
                  <Images size={16} />
                  {multiple ? 'Tambah dari pustaka' : 'Pilih dari pustaka'}
                </button>
              )}
              <UploadImage
                success={(picture) => {
                  onUpload(picture)
                  select(picture.image, -1)
                }}
                onBusy={onBusy}
              />
              <small>JPG, PNG, WebP · Maks. 4 MB</small>
            </div>
          )}
        </>
      )}
      <dialog
        className="dash-picker"
        ref={modal}
        aria-label="Pustaka gambar"
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close()
        }}
      >
        <div className="picker-inner">
          <div className="dash-panel-title">
            <h2>Pustaka gambar</h2>
            <button
              type="button"
              className="dash-icon"
              aria-label="Tutup pustaka"
              onClick={() => modal.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <div className="dash-search">
            <Search size={16} />
            <input
              aria-label="Cari gambar"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setCount(24)
              }}
              placeholder="Cari judul atau kategori…"
            />
          </div>
          <div className="picker-scroll">
            <div className="picker-grid">
              {visible.slice(0, count).map((item) => {
                const active = selected.includes(item.image)
                return (
                  <button
                    type="button"
                    key={item.image}
                    aria-pressed={active}
                    disabled={active && selected[target] !== item.image}
                    onClick={() => select(item.image)}
                  >
                    <Image src={photo(item.image)} width={210} height={146} alt="" />
                    <strong>{item.title}</strong>
                    {active && (
                      <span>
                        <Check size={16} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            {!visible.length && <div className="dash-empty">Tidak ada gambar yang cocok.</div>}
            {visible.length > count && (
              <button className="dash-btn" type="button" onClick={() => setCount(count + 24)}>
                Tampilkan lebih banyak
              </button>
            )}
          </div>
        </div>
      </dialog>
    </div>
  )
}

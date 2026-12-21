import { useRef, useState, type DragEvent } from 'react'
import { Crop, ImagePlus, Images, Trash2, Undo2, UploadCloud } from 'lucide-react'
import Image from '@/components/site-image'
import { photo } from '@/lib/format'
import { initialCrop, type PhotoTarget } from '@/lib/dashboard/crop'
import { PhotoCropper, type Selection } from './photo-cropper'
import { useMediaSource } from './media-sources'
import styles from './photo-editor.module.css'

type Props = {
  target: PhotoTarget
  image: string
  preview: string
  title: string
  onFile: (file: File | null, fromLibrary?: boolean) => void
  onLibrary?: () => void
  onRemove?: () => void
}

export function PhotoField({ target, image, preview, title, onFile, onLibrary, onRemove }: Props) {
  const teacher = target === 'guru'
  const upload = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [editor, setEditor] = useState<Selection>()
  const [previous, setPrevious] = useState<Selection>()
  const [error, setError] = useState('')
  const stored = useMediaSource(image ? photo(image) : '')
  const current = preview || stored
  function edit() {
    setError('')
    setEditor(preview && previous ? previous : { source: current, crop: initialCrop(target) })
  }
  function open(files: FileList) {
    const file = files[0]
    if (files.length !== 1) return setError('Pilih satu gambar saja.')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size)
      return setError('Pilih gambar JPG, PNG, atau WebP yang dapat dibaca.')
    if (file.size > 4194304) return setError('Ukuran gambar maksimal 4 MB.')
    setError('')
    setEditor({ source: file, crop: initialCrop(target) })
  }
  function drag(event: DragEvent) {
    event.preventDefault()
    if (!event.dataTransfer.types.includes('Files') || editor) return
    event.dataTransfer.dropEffect = 'copy'
    setDragging(true)
  }
  function clearDraft() {
    setPrevious(undefined)
    setError('')
    onFile(null)
  }
  return (
    <div
      className={styles.field}
      data-dragging={dragging}
      onDragEnter={drag}
      onDragOver={drag}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget))
          setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        if (!editor) open(event.dataTransfer.files)
      }}
    >
      <input
        type="file"
        hidden
        ref={upload}
        aria-label="Pilih berkas gambar"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          if (event.target.files?.length) open(event.target.files)
          event.target.value = ''
        }}
      />
      {current && (
        <div className={styles.selected}>
          <button className={styles.thumb} type="button" aria-label="Buka editor foto" onClick={edit}>
            <Image
              src={current}
              alt={title || 'Pratinjau gambar'}
              width={200}
              height={200}
              draggable={false}
              unoptimized={!!preview || current.startsWith('/media/')}
              loading="eager"
              className={teacher ? styles.square : target === 'fasilitas' ? styles.facility : styles.wide}
            />
          </button>
          <div className={styles.details}>
            <strong>{title || 'Gambar galeri'}</strong>
            <button type="button" className="dash-inline" onClick={edit}>
              <Crop size={16} /> {teacher ? 'Edit foto' : 'Edit gambar'}
            </button>
            {!teacher && !preview && image && stored !== photo(image) && (
              <button
                type="button"
                className="dash-inline"
                onClick={() => setEditor({ source: photo(image), crop: initialCrop(target) })}
              >
                <Undo2 size={15} /> Edit dari gambar awal
              </button>
            )}
            {preview && (
              <button type="button" className="dash-inline" onClick={clearDraft}>
                <Undo2 size={15} /> Batalkan perubahan foto
              </button>
            )}
          </div>
          {onRemove && (
            <button type="button" className="dash-icon" aria-label="Lepas foto profil" onClick={onRemove}>
              <Trash2 size={17} />
            </button>
          )}
        </div>
      )}
      <button type="button" className={styles.drop} onClick={() => upload.current?.click()}>
        <span className={styles.icon}>{dragging ? <ImagePlus size={22} /> : <UploadCloud size={22} />}</span>
        <span>
          {dragging ? (
            <strong>Lepaskan gambar di sini</strong>
          ) : (
            <>
              <strong>{current ? 'Ganti gambar' : 'Pilih gambar'}</strong>
              <span> atau seret ke sini</span>
            </>
          )}
          <small>JPG, PNG, WebP · Maks. 4&nbsp;MB</small>
        </span>
      </button>
      {onLibrary && (
        <button type="button" className={'dash-inline ' + styles.library} onClick={onLibrary}>
          <Images size={16} /> Pilih dari pustaka
        </button>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {editor && (
        <PhotoCropper
          target={target}
          selection={editor}
          onCancel={() => setEditor(undefined)}
          onApply={(file, selection) => {
            setPrevious(selection)
            onFile(file, typeof selection.source === 'string')
            setEditor(undefined)
          }}
        />
      )}
    </div>
  )
}

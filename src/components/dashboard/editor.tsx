'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from '@/components/site-link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ExternalLink, FileDown, FilePlus2, Save, X } from 'lucide-react'
import {
  basePath,
  readable,
  sections,
  slugify,
  type Editor,
  type Section,
  type Row,
  type Value,
  type Field,
  type Picture,
} from '@/lib/dashboard/catalog'
import { send, flash, type Outcome } from './request'
import { Feedback, Busy, Password } from './common'
import { PictureField } from './pictures'
import { PhotoField } from './photo-field'
import { ClassStats, Repeating } from './field-lists'
import { EditorAside } from './preview'

type Props = { section: Section; definition: Editor; data: Row; id?: string; images: Picture[] }

export function ContentEditor({ section, definition, data, id, images }: Props) {
  const [values, setValues] = useState(data)
  const [result, setResult] = useState<Outcome>()
  const [pictures, setPictures] = useState(images)
  const [file, setFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [illustration, setIllustration] = useState(false)
  const [changed, setDirty] = useState(false)
  const dirty = changed || Boolean(file)
  const [slugEdited, setSlugEdited] = useState(Boolean(data.slug))
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const doc = useRef<HTMLInputElement>(null)
  const alert = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const pending = saving || uploading
  const parent =
    definition.automatic && section !== 'halaman' && section !== 'ppdb' ? '/dashboard' : basePath(section)
  const preview = definition.preview
  useEffect(() => {
    if (photoPreview) return () => URL.revokeObjectURL(photoPreview)
  }, [photoPreview])
  function setPhoto(next: File | null, fromLibrary = false) {
    setIllustration(fromLibrary && pictures.some((p) => p.image === values.image && p.is_illustration))
    setPhotoPreview(next ? URL.createObjectURL(next) : '')
    setFile(next)
    if (section === 'galeri' && !id && !values.title && next) {
      change(
        'title',
        next.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim()
          .slice(0, 160),
      )
    }
    setResult(undefined)
  }
  useEffect(() => {
    if (!dirty) return
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    const navigate = (event: MouseEvent) => {
      const link = (event.target as Element)?.closest?.('a')
      if (
        !link ||
        link.target === '_blank' ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.defaultPrevented
      )
        return
      if (!confirm('Perubahan belum disimpan. Tinggalkan halaman ini?')) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', leave)
    document.addEventListener('click', navigate, true)
    return () => {
      window.removeEventListener('beforeunload', leave)
      document.removeEventListener('click', navigate, true)
    }
  }, [dirty])
  function change(name: string, value: Value) {
    setValues((previous) => {
      const next = { ...previous, [name]: value }
      if (name === 'title' && !slugEdited && definition.fields.some((f) => f.kind === 'slug'))
        next.slug = slugify(String(value))
      return next
    })
    if (name === 'slug') setSlugEdited(true)
    setResult(undefined)
    setDirty(true)
  }
  function showIssue(message: string, field?: string, status = 400) {
    setResult({ ok: false, message, status, field })
    requestAnimationFrame(() => {
      const element = field ? document.getElementById('field-' + field) : null
      const target =
        element?.querySelector<HTMLElement>('input:not([hidden]),textarea,select,button') ||
        element ||
        alert.current
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'center' })
    })
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending) return
    if (section === 'galeri' && !id && !file) {
      showIssue('Pilih gambar untuk ditambahkan ke pustaka.', 'image')
      return
    }
    const payload: Row = {}
    for (const f of definition.fields) {
      if (f.fixed) continue
      if (!f.optional && f.kind === 'image' && !values[f.name] && !photoPreview) {
        showIssue('Pilih atau unggah ' + f.label.toLowerCase() + '.', f.name)
        return
      }
      payload[f.name] = f.kind === 'toggle' ? Boolean(values[f.name]) : (values[f.name] ?? null)
    }
    if (section === 'statistik') {
      for (const key of ['students', 'groups']) payload[key] = (values[key] as number[]).map(Number)
    }
    if (
      section === 'pengguna' &&
      id &&
      data.active &&
      !payload.active &&
      !confirm('Nonaktifkan akses pengguna ini?')
    )
      return
    if (
      section === 'pengguna' &&
      id &&
      payload.password &&
      !confirm('Ganti kata sandi dan minta pengguna membuat sandi pribadi saat masuk berikutnya?')
    )
      return
    if (file && (section === 'guru' || section === 'fasilitas')) payload.is_illustration = illustration
    const body = { action: 'save', values: payload, id, revision: values.revision || undefined }
    let form: FormData | undefined
    if (file) {
      form = new FormData()
      form.set('data', JSON.stringify(body))
      form.set(section === 'karya' ? 'pdf' : 'image', file)
    }
    setSaving(true)
    const outcome = await send('/api/dashboard/' + section, form || body)
    setSaving(false)
    if (!outcome.ok) {
      showIssue(outcome.message, outcome.field, outcome.status)
      return
    }
    setDirty(false)
    setFile(null)
    if (doc.current) doc.current.value = ''
    if (definition.automatic) {
      setResult(outcome)
      setValues((prev) => ({ ...prev, revision: outcome.revision ?? null }))
      router.refresh()
      return
    }
    flash(
      section === 'pengguna' && !id
        ? 'Akun dibuat. Berikan kata sandi sementara melalui jalur privat.'
        : outcome.message,
    )
    router.replace(parent)
    router.refresh()
  }
  function render(field: Field) {
    const { name, label, kind, optional, hint } = field
    const fid = 'field-' + name
    const value = values[name]
    const text = readable(value)
    const labelText = (
      <>
        {label}
        {optional && <span> (opsional)</span>}
      </>
    )
    const attrs = {
      id: fid,
      name,
      required: !optional,
      disabled: field.fixed,
      'aria-invalid': result?.field === name || undefined,
      'aria-describedby': hint ? fid + '-hint' : undefined,
    }
    const helper = hint && <small id={fid + '-hint'}>{hint}</small>
    if (kind === 'number' && name === 'interval') {
      const fixed = (values.slides as string[]).length < 2
      return (
        <div className="dash-field dash-interval">
          <div className="interval-title">
            <label htmlFor={fid}>{label}</label>
            <output htmlFor={fid}>{text} detik</output>
          </div>
          <input
            id={fid}
            name={name}
            type="range"
            min={field.min}
            max={field.max}
            step={1}
            value={text}
            disabled={fixed}
            aria-valuetext={text + ' detik'}
            aria-describedby={fid + '-hint'}
            onChange={(e) => change(name, e.target.valueAsNumber)}
          />
          <div className="interval-scale" aria-hidden="true">
            <small>Cepat · {field.min} dtk</small>
            <small>{field.max} dtk · Lambat</small>
          </div>
          {fixed ? (
            <small id={fid + '-hint'}>Tambahkan foto kedua untuk mengaktifkan pergantian otomatis.</small>
          ) : (
            helper
          )}
        </div>
      )
    }
    if (kind === 'toggle')
      return (
        <label className="dash-switch">
          <input
            type="checkbox"
            name={name}
            checked={Boolean(value)}
            onChange={(e) => change(name, e.target.checked)}
          />
          <span className="dash-toggle" />
          <span>
            {label}
            {hint && <small>{hint}</small>}
          </span>
        </label>
      )
    if (kind === 'image' || kind === 'slides')
      return (
        <PictureField
          name={name}
          label={label}
          hint={hint}
          optional={optional}
          multiple={kind === 'slides'}
          editor={
            section === 'guru' || section === 'fasilitas'
              ? { target: section, preview: photoPreview, onFile: setPhoto }
              : undefined
          }
          pictures={pictures}
          selected={Array.isArray(value) ? (value as string[]) : text ? [text] : []}
          onBusy={setUploading}
          onUpload={(item) => setPictures((items) => [item, ...items])}
          onChange={(items) => change(name, kind === 'slides' ? items : items[0] || null)}
        />
      )
    if (['lines', 'sections', 'links', 'timeline'].includes(kind))
      return <Repeating field={field} value={value} change={(v) => change(name, v)} />
    if (kind === 'pdf')
      return (
        <div className="dash-field" id={fid}>
          <div className="dash-label">{labelText}</div>
          <div className="dash-pick-actions">
            {value && (
              <a className="dash-inline" href={'/media/' + text} target="_blank">
                <FileDown size={16} />
                Unduh PDF saat ini
              </a>
            )}
            <input
              ref={doc}
              hidden
              type="file"
              aria-label="Pilih PDF"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                const selected = e.target.files?.[0]
                if (!selected) return
                if (selected.size > 4194304 || selected.type !== 'application/pdf') {
                  showIssue('Pilih PDF berukuran hingga 4 MB.', name)
                  e.target.value = ''
                  return
                }
                setFile(selected)
                setDirty(true)
                setResult(undefined)
              }}
            />
            <button type="button" className="dash-btn" onClick={() => doc.current?.click()}>
              <FilePlus2 size={16} />
              {file ? 'Pilih ulang' : value ? 'Ganti PDF' : 'Tambah PDF'}
            </button>
            {file && <span>{file.name}</span>}
            {(file || value) && (
              <button
                type="button"
                className="dash-inline"
                onClick={() => {
                  if (file) {
                    if (doc.current) doc.current.value = ''
                    setFile(null)
                  } else change(name, null)
                }}
              >
                <X size={15} />
                {file ? 'Batalkan pilihan' : 'Lepas PDF'}
              </button>
            )}
          </div>
          {helper}
        </div>
      )
    if (kind === 'password')
      return (
        <Password
          {...attrs}
          label={label}
          hint={hint}
          minLength={field.min}
          maxLength={field.max}
          autoComplete="new-password"
          value={text}
          onChange={(e) => change(name, e.target.value)}
        />
      )
    return (
      <div className="dash-field">
        <label htmlFor={fid}>{labelText}</label>
        {kind === 'long' || kind === 'body' ? (
          <textarea
            {...attrs}
            rows={kind === 'body' || name === 'welcome_message' ? 10 : 4}
            placeholder={field.placeholder}
            value={text}
            maxLength={field.max}
            onChange={(e) => change(name, e.target.value)}
          />
        ) : kind === 'select' ? (
          <select {...attrs} value={text} onChange={(e) => change(name, e.target.value)}>
            {field.choices?.map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        ) : (
          <div className={kind === 'slug' ? 'dash-slug' : undefined}>
            {kind === 'slug' && <span>/{section}/</span>}
            <input
              {...attrs}
              value={text}
              type={kind === 'slug' ? 'text' : kind}
              min={field.min}
              max={kind === 'number' ? field.max : undefined}
              step={kind === 'number' ? (field.fractional ? 'any' : 1) : undefined}
              maxLength={kind === 'number' ? undefined : field.max}
              autoComplete="off"
              placeholder={field.placeholder}
              onChange={(e) => change(name, e.target.value)}
            />
          </div>
        )}
        {helper}
      </div>
    )
  }
  const wide =
    section === 'statistik' ||
    section === 'pengguna' ||
    section === 'akreditasi' ||
    (section === 'halaman' && ['kebijakan-privasi', 'syarat-ketentuan', 'sumber'].includes(id || ''))
  return (
    <>
      <Link className="dash-return" href={parent} prefetch={false}>
        <ChevronLeft size={16} />
        {parent === '/dashboard' ? 'Ringkasan' : sections[section]}
      </Link>
      <div className="dash-head">
        <div>
          <h1>{definition.title}</h1>
          <p>{definition.intro}</p>
        </div>
        {preview && (
          <a className="dash-btn" href={preview} target="_blank" rel="noreferrer">
            <ExternalLink size={16} />
            Lihat halaman
          </a>
        )}
      </div>
      <div className={'dash-editor' + (wide ? ' no-preview' : '')}>
        <form className="dash-panel" onSubmit={submit} data-unsaved={dirty}>
          <fieldset disabled={saving}>
            <div className="dash-fields">
              {section === 'galeri' && (
                <div className="dash-field span-2" id="field-image">
                  <div className="dash-label">Gambar</div>
                  <PhotoField
                    target="galeri"
                    image={id || ''}
                    title={readable(values.title)}
                    preview={photoPreview}
                    onFile={setPhoto}
                  />
                  {id && <small>Perubahan gambar berlaku di semua halaman yang menggunakannya.</small>}
                </div>
              )}
              {definition.fields.map((field) => (
                <div key={field.name} className={field.full ? 'span-2' : ''}>
                  {render(field)}
                  {result?.field === field.name && <div className="dash-field-error">{result.message}</div>}
                </div>
              ))}
            </div>
            {section === 'statistik' && <ClassStats data={values} change={change} />}
          </fieldset>
          <div className="dash-save">
            <div ref={alert} tabIndex={-1}>
              <Feedback outcome={result} />
            </div>
            <div className="save-actions">
              <span>
                {dirty
                  ? 'Perubahan belum disimpan'
                  : definition.automatic
                    ? 'Perubahan langsung tampil di situs'
                    : ''}
              </span>
              <Link href={parent} className="dash-btn" prefetch={false}>
                Batal
              </Link>
              <button type="submit" disabled={pending} className="dash-btn dash-primary">
                {pending ? <Busy /> : <Save size={17} />}
                {saving
                  ? 'Menyimpan…'
                  : uploading
                    ? 'Mengunggah…'
                    : !id && section === 'pengguna'
                      ? 'Buat akun'
                      : 'Simpan perubahan'}
              </button>
            </div>
          </div>
        </form>
        {!wide && (
          <EditorAside
            section={section}
            values={values}
            photoPreview={photoPreview}
            notice={definition.notice}
            id={id}
          />
        )}
      </div>
    </>
  )
}

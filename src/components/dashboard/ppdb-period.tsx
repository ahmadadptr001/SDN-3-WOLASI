'use client'
import Link from '@/components/site-link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { CalendarDays, ChevronLeft, FileCheck2, Plus, Save, Trash2 } from 'lucide-react'
import { dateToday } from '@/lib/dashboard/catalog'
import {
  tracks,
  trackKeys,
  defaultsForPeriod,
  type PeriodDraft,
  type Requirement,
  type Period,
} from '@/lib/ppdb/model'
import { sendAdmission, type ResponseData } from '../ppdb/request'
import { Busy, Feedback } from './common'
import { flash } from './request'
import { DeletePeriod, periodLocked } from './delete-period'

export function PeriodForm({ initial, locked }: { initial?: Period; locked: boolean }) {
  const router = useRouter()
  const [form, setForm] = useState<PeriodDraft>(() =>
    initial
      ? {
          year: initial.year,
          name: initial.name,
          enabled: initial.enabled,
          capacity: initial.capacity,
          tracks: initial.tracks,
          requirements: initial.requirements,
          instructions: initial.instructions,
          opens_on: initial.opens_on,
          closes_on: initial.closes_on,
          correct_until: initial.correct_until,
          announce_on: initial.announce_on,
          enroll_until: initial.enroll_until,
        }
      : defaultsForPeriod(Number(dateToday().slice(0, 4)) + (Number(dateToday().slice(5, 7)) > 8 ? 1 : 0)),
  )
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const busy = saving || deleting
  const [result, setResult] = useState<ResponseData>()
  const [dirty, setDirty] = useState(false)
  function change(values: Partial<PeriodDraft>) {
    setForm((previous) => ({ ...previous, ...values }))
    setResult(undefined)
    setDirty(true)
  }
  function updateRequirement(i: number, values: Partial<Requirement>) {
    change({ requirements: form.requirements.map((item, k) => (i === k ? { ...item, ...values } : item)) })
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    if (!form.tracks.length) {
      setResult({ ok: false, status: 400, message: 'Pilih minimal satu jalur.' })
      return
    }
    if (
      form.enabled &&
      !initial?.enabled &&
      !confirm('Aktifkan periode ini untuk menerima pendaftaran sesuai jadwal yang dipilih?')
    )
      return
    setSaving(true)
    const result = await sendAdmission('panitia', {
      action: 'period',
      id: initial?.id,
      revision: initial?.revision,
      period: form,
    })
    if (!result.ok) {
      setResult(result)
      setSaving(false)
      return
    }
    setDirty(false)
    flash(result.message)
    router.replace('/dashboard/ppdb?periode=' + result.id)
    router.refresh()
  }
  const dates = [
    ['opens_on', 'Pendaftaran dibuka', true],
    ['closes_on', 'Hari terakhir pendaftaran', true],
    ['correct_until', 'Batas perbaikan berkas', true],
    ['announce_on', 'Tanggal pengumuman', false],
    ['enroll_until', 'Batas daftar ulang', false],
  ] as const
  return (
    <div className="admissions">
      <Link className="dash-return" href="/dashboard/ppdb" prefetch={false}>
        <ChevronLeft size={16} />
        Penerimaan murid
      </Link>
      <div className="dash-head">
        <div>
          <h1>{initial ? 'Atur periode' : 'Periode baru'}</h1>
          <p>Pastikan jadwal, daya tampung, dan persyaratan sudah disetujui sekolah.</p>
        </div>
      </div>
      <form className="admission-editor" onSubmit={save} data-unsaved={dirty}>
        <div className="dash-stack">
          <fieldset className="dash-panel dash-form-panel" disabled={busy}>
            <h2>
              <CalendarDays size={21} />
              Jadwal dan daya tampung
            </h2>
            <div className="dash-fields">
              <label className="dash-field">
                Tahun masuk
                <input
                  id="period-year"
                  disabled={locked}
                  type="number"
                  required
                  min={2020}
                  max={2200}
                  value={form.year || ''}
                  onChange={(e) => change({ year: Number(e.target.value) })}
                />
              </label>
              <label className="dash-field">
                Nama periode
                <input
                  id="period-name"
                  type="text"
                  required
                  maxLength={70}
                  value={form.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
              <label className="dash-field">
                Daya tampung
                <input
                  id="period-capacity"
                  type="number"
                  placeholder="Jumlah kursi"
                  required
                  min={1}
                  max={5000}
                  value={form.capacity || ''}
                  onChange={(e) => change({ capacity: Number(e.target.value) })}
                />
              </label>
              {dates.map(([key, label, required]) => (
                <label key={key} className="dash-field">
                  {label}
                  {!required && ' (opsional)'}
                  <input
                    type="date"
                    id={'period-' + key}
                    required={required}
                    value={form[key] ?? ''}
                    min={
                      key === 'opens_on'
                        ? undefined
                        : key === 'closes_on'
                          ? form.opens_on
                          : key === 'correct_until'
                            ? form.closes_on
                            : key === 'announce_on'
                              ? form.correct_until
                              : form.announce_on || form.correct_until
                    }
                    onChange={(e) => change({ [key]: e.target.value || (required ? '' : null) })}
                  />
                </label>
              ))}
              <label className="dash-field span-2">
                Petunjuk daftar ulang
                <textarea
                  id="period-instructions"
                  maxLength={1800}
                  rows={4}
                  value={form.instructions}
                  onChange={(e) => change({ instructions: e.target.value })}
                  placeholder="Lokasi, jam pelayanan, dan berkas asli yang dibawa…"
                />
                <small>Terlihat oleh keluarga yang diterima.</small>
              </label>
            </div>
          </fieldset>
          <fieldset className="dash-panel dash-form-panel" disabled={busy || locked}>
            <h2>
              <FileCheck2 size={21} />
              Jalur dan berkas wajib
            </h2>
            {locked && <p>Pengajuan sudah ada. Tahun, jalur, dan daftar berkas dikunci untuk periode ini.</p>}
            <div className="admission-checks">
              {trackKeys.map((key) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={form.tracks.includes(key)}
                    onChange={(e) =>
                      change({
                        tracks: e.target.checked
                          ? [...form.tracks, key]
                          : form.tracks.filter((v) => v !== key),
                      })
                    }
                  />
                  {tracks[key]}
                </label>
              ))}
            </div>
            <p>Persyaratan khusus hanya muncul pada jalur yang diaktifkan. Maksimal 12 jenis berkas.</p>
            {form.requirements.map((item, i) => (
              <div key={item.key} className="admission-condition">
                <label className="dash-field">
                  Berkas {i + 1}
                  <textarea
                    rows={2}
                    required
                    maxLength={145}
                    minLength={2}
                    value={item.label}
                    onChange={(e) => updateRequirement(i, { label: e.target.value })}
                  />
                </label>
                <label className="dash-field">
                  Untuk jalur
                  <select
                    value={item.track}
                    onChange={(e) => updateRequirement(i, { track: e.target.value as Requirement['track'] })}
                  >
                    <option value="all">Semua jalur</option>
                    {trackKeys.map((key) => (
                      <option key={key} value={key}>
                        {tracks[key]}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="dash-icon"
                  aria-label={'Hapus berkas ' + (i + 1)}
                  disabled={form.requirements.length === 1}
                  onClick={() => change({ requirements: form.requirements.filter((_, j) => i !== j) })}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            {form.requirements.length < 12 && (
              <button
                type="button"
                className="dash-btn"
                onClick={() =>
                  change({
                    requirements: [
                      ...form.requirements,
                      { key: 'file-' + crypto.randomUUID().slice(0, 16), label: '', track: 'all' },
                    ],
                  })
                }
              >
                <Plus size={16} />
                Tambah persyaratan
              </button>
            )}
          </fieldset>
        </div>
        <aside className="dash-panel dash-form-panel">
          <h2>Publikasi periode</h2>
          <p>Semua tanggal mengikuti WITA. Pendaftaran ditutup pada akhir hari terakhir.</p>
          <label className="dash-switch">
            <input
              id="period-enabled"
              type="checkbox"
              checked={form.enabled}
              disabled={busy}
              onChange={(e) => change({ enabled: e.target.checked })}
            />
            <span className="dash-toggle" />
            <span>Aktifkan sesuai jadwal</span>
          </label>
          <small>
            Hanya satu periode yang bisa aktif. Saat dinonaktifkan, pengajuan baru ditutup. Perbaikan yang
            telah diminta tetap tersedia hingga batasnya.
          </small>
          <small>Jika tanggal pengumuman kosong, hasil langsung terlihat saat keputusan disimpan.</small>
          <Feedback outcome={result} />
          <button className="dash-btn dash-primary" type="submit" disabled={busy}>
            {saving ? <Busy /> : <Save size={17} />}Simpan periode
          </button>
          <Link className="dash-btn" href="/dashboard/ppdb" prefetch={false}>
            Batal
          </Link>
          {initial && (
            <div className="period-removal">
              <DeletePeriod
                period={initial}
                locked={locked}
                busy={busy}
                deleting={deleting}
                setDeleting={setDeleting}
                onResult={(response) => {
                  if (!response.ok) return setResult(response)
                  setDirty(false)
                  flash(response.message)
                  router.replace('/dashboard/ppdb')
                  router.refresh()
                }}
              />
              {locked && <small className="period-lock">{periodLocked}</small>}
            </div>
          )}
        </aside>
      </form>
    </div>
  )
}

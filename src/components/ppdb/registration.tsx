'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, FileCheck2, LockKeyhole, ShieldCheck } from 'lucide-react'
import Link from '@/components/site-link'
import {
  consentText,
  emptyFamily,
  periodTitle,
  requirementsFor,
  tracks,
  type Details,
  type Period,
  type Family,
} from '@/lib/ppdb/model'
import { dateText } from '@/lib/format'
import { FamilyFields, FamilySummary, Notice, ProgressIcon, RegistrationProgress, headings } from './fields'
import { PinInput, usePinCheck, pinHint } from './pin'
import { ForgotPin } from './recovery'
import { sendAdmission, type ResponseData } from './request'
import { FamilyPortal } from './portal'

export function Registration({ period, school }: { period: Period; school: string }) {
  const [step, setStep] = useState(0)
  const [track, setTrack] = useState(period.tracks[0])
  const [family, setFamily] = useState<Family>(emptyFamily)
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<ResponseData>()
  const [details, setDetails] = useState<Details>()
  const pins = usePinCheck()
  const title = useRef<HTMLHeadingElement>(null)
  const dirty = Boolean(!details && !outcome?.code && (step > 0 || Object.values(family).some(Boolean)))
  useEffect(() => {
    if (!dirty) return
    const onNavigate = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest('a') : null
      if (
        !link ||
        link.target === '_blank' ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0
      )
        return
      if (!window.confirm('Data belum tersimpan. Tinggalkan pendaftaran ini?')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    document.addEventListener('click', onNavigate, true)
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', onNavigate, true)
    }
  }, [dirty])
  const navigate = (target: number) => {
    setStep(target)
    pins.reset()
    setOutcome(undefined)
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true })
      title.current?.scrollIntoView({ block: 'center' })
    })
  }
  async function next(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    if (step < 2) {
      navigate(step + 1)
      return
    }
    if (!pins.validate(e.currentTarget)) return
    const form = new FormData(e.currentTarget)
    const pin = form.get('pin')
    setBusy(true)
    setOutcome(undefined)
    const result = await sendAdmission('keluarga', {
      action: 'create',
      period: period.id,
      periodRevision: period.revision,
      family,
      track,
      pin,
      consent: form.has('consent'),
    })
    setBusy(false)
    setOutcome(result)
    if (result.ok) {
      setDetails(result.details)
      setFamily(emptyFamily)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }
  if (details)
    return (
      <FamilyPortal
        initial={details}
        school={school}
        welcome
        onExit={() => window.location.replace('/ppdb/status')}
      />
    )
  if (outcome?.code)
    return (
      <div className="spmb-surface">
        <h2>Draf tersimpan</h2>
        <p>{outcome.message}</p>
        <strong className="spmb-number">{outcome.code}</strong>
        <Link href="/ppdb/status" className="btn primary">
          Masuk dan lanjutkan
        </Link>
      </div>
    )
  return (
    <>
      <p className="spmb-subtitle">Kelas I · {periodTitle(period)}</p>
      <RegistrationProgress step={step} />
      <div className="spmb-layout">
        <form key={step} className="spmb-surface spmb-registration" method="post" onSubmit={next}>
          <h2 tabIndex={-1} ref={title}>
            {headings[step]}
          </h2>
          {step === 2 && (
            <p className="spmb-tip">
              Pastikan jalur dan data keluarga sudah sesuai. Pilihan jalur tidak dapat diubah setelah draf
              tersimpan.
            </p>
          )}
          <fieldset disabled={busy}>
            {step === 0 && (
              <>
                <label className="spmb-field spmb-track">
                  Jalur pendaftaran
                  <select
                    id="ppdb-track"
                    value={track}
                    onChange={(e) => setTrack(e.target.value as typeof track)}
                  >
                    {period.tracks.map((id) => (
                      <option key={id} value={id}>
                        {tracks[id]}
                      </option>
                    ))}
                  </select>
                </label>
                <FamilyFields year={period.year} family={family} onChange={setFamily} part="child" />
              </>
            )}
            {step === 1 && (
              <FamilyFields year={period.year} family={family} onChange={setFamily} part="guardian" />
            )}
            {step === 2 && (
              <>
                <FamilySummary family={family} track={track} />
                <h3 className="spmb-minor">
                  <LockKeyhole size={19} />
                  Buat PIN pribadi
                </h3>
                <p className="spmb-tip">{pinHint} Simpan PIN untuk mengecek status dan memperbaiki berkas.</p>
                <div className="spmb-fields" onInput={() => setOutcome(undefined)}>
                  <PinInput label="PIN pribadi" name="pin" id="ppdb-pin" validate={pins.validate} />
                  <PinInput label="Ulangi PIN" name="repeat" id="ppdb-repeat" validate={pins.validate} />
                </div>
                {pins.issue && <Notice result={{ ok: false, message: pins.issue }} />}
                <label className="spmb-consent">
                  <input type="checkbox" required name="consent" />
                  <span>
                    {consentText}{' '}
                    <a target="_blank" rel="noreferrer" href="/kebijakan-privasi">
                      Kebijakan privasi
                    </a>
                  </span>
                </label>
              </>
            )}
          </fieldset>
          <Notice result={outcome} />
          {outcome?.status === 409 && (
            <div className="spmb-actions">
              <Link className="more" href="/ppdb/status">
                Cek status
              </Link>
              <Link className="more" href="/kontak?topik=ppdb#pesan">
                Tanya panitia
              </Link>
            </div>
          )}
          <div className="spmb-actions spmb-footer-actions">
            {step > 0 ? (
              <button className="more" type="button" onClick={() => navigate(step - 1)} disabled={busy}>
                <ChevronLeft size={18} />
                Kembali
              </button>
            ) : (
              <Link className="more" href="/ppdb/status">
                Sudah punya nomor?
              </Link>
            )}
            <button className="btn primary" disabled={busy || (step === 2 && !pins.ready)} type="submit">
              {busy ? (
                <>
                  <ProgressIcon />
                  Menyimpan…
                </>
              ) : (
                <>
                  {step === 2 ? 'Simpan dan lanjutkan' : 'Lanjutkan'}
                  <ChevronRight size={17} />
                </>
              )}
            </button>
          </div>
        </form>
        <aside className="spmb-side">
          <h2>Siapkan berkas</h2>
          <p aria-live="polite">
            Jalur {tracks[track]} · hingga {dateText(period.closes_on)}
          </p>
          <ul>
            {requirementsFor(period, track).map((req) => (
              <li key={req.key}>
                <FileCheck2 size={17} />
                {req.label}
              </li>
            ))}
          </ul>
          <small>PDF, JPG, PNG, atau WebP. Maksimal 4 MB per dokumen.</small>
          <p className="spmb-tip">
            <ShieldCheck size={17} />
            Nomor pendaftaran diberikan setelah Anda menyimpan data. Lengkapi berkas dan tekan Kirim
            pendaftaran agar panitia dapat memeriksa pengajuan.
          </p>
          <ForgotPin disabled={busy} />
        </aside>
      </div>
    </>
  )
}

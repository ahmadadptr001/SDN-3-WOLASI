import { useEffect, useRef, useState, type FormEvent } from 'react'
import { PenLine, LockKeyhole, Undo2, X } from 'lucide-react'
import { emptyFamily, type Details, type Family } from '@/lib/ppdb/model'
import type { ResponseData } from './request'
import { FamilyFields, Notice, ProgressIcon } from './fields'
import { PinInput, usePinCheck, pinHint } from './pin'
import { ForgotPin } from './recovery'

type Action = 'family' | 'withdraw' | 'pin'
export type FamilyRequest = (data: Record<string, unknown> | FormData) => Promise<ResponseData | undefined>
type Props = { details: Details; run: FamilyRequest; busy: boolean }

export function FamilyTools({ editable, ...props }: Props & { editable: boolean }) {
  const [mode, setMode] = useState<Action>()
  const {
    busy,
    details: { application: a },
  } = props
  return (
    <div className="spmb-tools">
      <div className="spmb-actions">
        {editable && (
          <button type="button" className="more" disabled={busy} onClick={() => setMode('family')}>
            <PenLine size={16} />
            Ubah data
          </button>
        )}
        <button type="button" className="more" disabled={busy} onClick={() => setMode('pin')}>
          <LockKeyhole size={16} />
          Ganti PIN
        </button>
        <ForgotPin code={a.code} disabled={busy} />
        {!['rejected', 'enrolled', 'withdrawn'].includes(a.status) && (
          <button type="button" className="more" disabled={busy} onClick={() => setMode('withdraw')}>
            <Undo2 size={16} />
            Tarik pengajuan
          </button>
        )}
      </div>
      {mode && <FamilyDialog {...props} mode={mode} close={() => setMode(undefined)} />}
    </div>
  )
}

function FamilyDialog({ details, run, busy, mode, close }: Props & { mode: Action; close: () => void }) {
  const a = details.application
  const [family, setFamily] = useState<Family>(
    () => Object.fromEntries(Object.keys(emptyFamily).map((k) => [k, a[k as keyof Family]])) as Family,
  )
  const [error, setError] = useState<string>()
  const pins = usePinCheck()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || (mode !== 'family' && !pins.validate(e.currentTarget))) return
    const form = new FormData(e.currentTarget)
    const pin = form.get('pin')
    if (mode === 'withdraw' && !confirm('Tarik pendaftaran ini? Pengajuan tidak akan diproses lebih lanjut.'))
      return
    setError(undefined)
    const next =
      mode === 'family' ? { family } : mode === 'pin' ? { pin, previous: form.get('previous') } : { pin }
    const outcome = await run({ action: mode, id: a.id, revision: a.revision, ...next })
    if (outcome?.ok) close()
    else setError(outcome?.message)
  }
  return (
    <dialog
      className="spmb-edit-dialog"
      ref={dialog}
      aria-labelledby="spmb-edit-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <form method="post" onSubmit={save} className="spmb-update" onInput={() => setError(undefined)}>
        <div className="spmb-dialog-title">
          <h3 id="spmb-edit-title">
            {{ family: 'Perbaiki data', pin: 'Ganti PIN pribadi', withdraw: 'Tarik pengajuan' }[mode]}
          </h3>
          <button type="button" disabled={busy} aria-label="Tutup" onClick={close}>
            <X size={20} />
          </button>
        </div>
        <fieldset disabled={busy}>
          {mode !== 'family' && <input hidden type="text" autoComplete="username" value={a.code} readOnly />}
          {mode === 'family' ? (
            <>
              {a.status === 'revision' && (
                <p className="spmb-tip">
                  Berkas akan diperiksa kembali jika data calon murid atau wali berubah.
                </p>
              )}
              <FamilyFields family={family} onChange={setFamily} year={details.period.year} />
            </>
          ) : mode === 'pin' ? (
            <>
              <p className="spmb-tip">Setelah menyimpan, masuk kembali dengan PIN baru.</p>
              <PinInput
                name="previous"
                label="PIN saat ini"
                id="spmb-previous"
                autoComplete="current-password"
                validate={pins.validate}
              />
              <PinInput name="pin" label="PIN baru" id="spmb-new" hint={pinHint} validate={pins.validate} />
              <PinInput name="repeat" label="Ulangi PIN baru" id="spmb-repeat" validate={pins.validate} />
            </>
          ) : (
            <>
              <p className="spmb-tip">
                Pendaftaran yang ditarik tidak akan diproses lagi. Masukkan PIN untuk melanjutkan.
              </p>
              <PinInput
                name="pin"
                label="Konfirmasi PIN"
                id="spmb-confirm"
                autoComplete="current-password"
                validate={pins.validate}
              />
            </>
          )}
          {(pins.issue || error) && <Notice result={{ ok: false, message: pins.issue || error || '' }} />}
          <div className="spmb-actions">
            <button type="button" className="btn secondary" onClick={close}>
              Batal
            </button>
            <button type="submit" className="btn primary" disabled={mode !== 'family' && !pins.ready}>
              {busy && <ProgressIcon />}
              {{ family: 'Simpan data', pin: 'Simpan PIN', withdraw: 'Ya, tarik pengajuan' }[mode]}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  )
}

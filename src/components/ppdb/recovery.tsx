'use client'

import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import Link from '@/components/site-link'
import { Check, CheckCircle2, KeyRound, MailCheck, Search, Send, X } from 'lucide-react'
import { Notice, ProgressIcon } from './fields'
import { PinInput, usePinCheck, pinHint } from './pin'
import { sendAdmission, type ResponseData } from './request'

type RequestProps = { code?: string; disabled?: boolean; fromHash?: boolean }

export function ForgotPin({ code, disabled, fromHash }: RequestProps) {
  const modal = useRef<HTMLDialogElement>(null)
  const [startCode, setStartCode] = useState<string>()
  const [verified, setVerified] = useState('')
  const [result, setResult] = useState<ResponseData>()
  const [busy, setBusy] = useState(false)
  const waiting = result?.ok === true

  useEffect(() => {
    if (!fromHash) return
    function openFromHash() {
      if (window.location.hash !== '#lupa-pin') return
      history.replaceState(history.state, '', location.pathname + location.search)
      setStartCode('')
    }
    const frame = requestAnimationFrame(openFromHash)
    window.addEventListener('hashchange', openFromHash)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('hashchange', openFromHash)
    }
  }, [fromHash])

  useEffect(() => {
    if (startCode === undefined) return
    if (!modal.current?.open) modal.current?.showModal()
    const frame = requestAnimationFrame(() => {
      const selector = waiting
        ? '.spmb-wait'
        : verified
          ? '#forgot-email'
          : code
            ? 'button[type=submit]'
            : '#forgot-code'
      modal.current?.querySelector<HTMLElement>(selector)?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [startCode, verified, waiting, code])

  async function request(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || disabled) return
    const values = new FormData(e.currentTarget)
    const number = verified || String(values.get('forgot-code')).trim().toUpperCase()
    setBusy(true)
    setResult(undefined)
    const response = await sendAdmission(
      'keluarga',
      verified
        ? { action: 'forgot', code: number, email: String(values.get('forgot-email')).trim().toLowerCase() }
        : { action: 'verify_code', code: number },
    )
    setBusy(false)
    if (!verified && response.ok) {
      setStartCode(number)
      setVerified(number)
      return
    }
    if (response.status === 403) setVerified('')
    setResult(response)
  }

  function open() {
    const login = document.getElementById('status-code')
    setStartCode(code ?? (login instanceof HTMLInputElement ? login.value.trim().toUpperCase() : ''))
  }

  return (
    <>
      <button
        type="button"
        className="more spmb-forgot-btn"
        onClick={open}
        disabled={disabled}
        aria-haspopup="dialog"
      >
        <KeyRound size={16} />
        Lupa PIN?
      </button>
      {startCode !== undefined && (
        <dialog
          className="spmb-edit-dialog spmb-forgot"
          ref={modal}
          aria-labelledby="forgot-title"
          onCancel={(e) => {
            if (busy) e.preventDefault()
          }}
          onClose={() => {
            setStartCode(undefined)
            setVerified('')
            setResult(undefined)
          }}
        >
          <div className="spmb-dialog-title">
            <h3 id="forgot-title">{waiting ? 'Tunggu konfirmasi panitia' : 'Lupa PIN?'}</h3>
            <button type="button" aria-label="Tutup" onClick={() => modal.current?.close()} disabled={busy}>
              <X size={20} />
            </button>
          </div>
          {waiting ? (
            <div className="spmb-wait" role="status" tabIndex={-1}>
              <MailCheck size={32} aria-hidden />
              <p>{result.message}</p>
              <p className="spmb-tip">
                Jika disetujui, tautan untuk membuat PIN baru berlaku satu kali selama 30 menit. Periksa juga
                folder spam.
              </p>
              <button type="button" className="btn primary" onClick={() => modal.current?.close()}>
                Mengerti
              </button>
            </div>
          ) : (
            <form
              className="spmb-update"
              method="post"
              onSubmit={request}
              onInput={() => setResult(undefined)}
            >
              <ol className="spmb-verify-steps" aria-label="Langkah pemulihan">
                <li aria-current={!verified ? 'step' : undefined} data-done={!!verified}>
                  <span>{verified ? <Check size={14} aria-hidden /> : 1}</span>Nomor pendaftaran
                </li>
                <li aria-current={verified ? 'step' : undefined}>
                  <span>2</span>Email wali
                </li>
              </ol>
              <fieldset disabled={busy}>
                {verified ? (
                  <div className="spmb-checked-code" role="status">
                    <CheckCircle2 size={18} aria-hidden />
                    <div>
                      Nomor ditemukan<strong>{verified}</strong>
                    </div>
                    {!code && (
                      <button
                        type="button"
                        onClick={() => {
                          setVerified('')
                          setResult(undefined)
                        }}
                      >
                        Ubah
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <p className="spmb-tip">
                      Kami akan memeriksa nomor yang tertera pada bukti pendaftaran Anda.
                    </p>
                    <label className="spmb-field">
                      Nomor pendaftaran
                      <input
                        name="forgot-code"
                        id="forgot-code"
                        defaultValue={startCode}
                        readOnly={!!code}
                        placeholder="WLS-YYYY-XXXXXXXXXXXX"
                        spellCheck={false}
                        autoCapitalize="characters"
                        autoComplete="off"
                        required
                        maxLength={30}
                        pattern="[Ww][Ll][Ss]-[0-9]{4}-[a-fA-F0-9]{12}"
                        title="Masukkan nomor pendaftaran sesuai bukti pendaftaran"
                        aria-invalid={result?.status === 404 || undefined}
                        onBlur={(e) => {
                          e.currentTarget.value = e.currentTarget.value.trim().toUpperCase()
                        }}
                      />
                    </label>
                  </>
                )}
                {verified && (
                  <>
                    <label className="spmb-field">
                      Email wali
                      <input
                        type="email"
                        id="forgot-email"
                        name="forgot-email"
                        required
                        maxLength={254}
                        autoComplete="email"
                        spellCheck={false}
                        placeholder="nama@contoh.id"
                        aria-describedby="forgot-email-help"
                      />
                    </label>
                    <p className="spmb-forgot-note" id="forgot-email-help">
                      Gunakan email saat mendaftar. Panitia akan mengirim konfirmasi ke alamat tersebut
                      setelah memeriksa permintaan.
                    </p>
                  </>
                )}
                <Notice result={result} />
                {(result?.status === 409 || result?.status === 404) && (
                  <Link className="more spmb-contact-link" href="/kontak?topik=ppdb#pesan">
                    Hubungi panitia
                  </Link>
                )}
                <div className="spmb-actions">
                  <button type="button" className="btn secondary" onClick={() => modal.current?.close()}>
                    Batal
                  </button>
                  <button type="submit" className="btn primary">
                    {busy ? <ProgressIcon /> : verified ? <Send size={16} /> : <Search size={16} />}
                    {verified ? 'Kirim permintaan' : 'Periksa nomor'}
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </dialog>
      )}
    </>
  )
}

export function RecoverPin() {
  const token = useRef('')
  const [link, setLink] = useState<{ valid: boolean; version: number }>()
  useEffect(() => {
    let frame = 0
    function readLink() {
      // Buka juga tautan email kedua di tab yang sama, tanpa menyimpan token di riwayat.
      if (location.hash) {
        token.current = /^#token=([a-f0-9]{64})$/.exec(location.hash)?.[1] ?? ''
        history.replaceState(null, '', location.pathname)
      }
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const valid = !!token.current
        setLink((old) => ({ valid, version: (old?.version ?? 0) + 1 }))
      })
    }
    readLink()
    window.addEventListener('hashchange', readLink)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('hashchange', readLink)
    }
  }, [])
  if (!link)
    return (
      <p role="status" className="spmb-tip">
        Menyiapkan formulir…
      </p>
    )
  return <RecoveryForm key={link.version} valid={link.valid} tokenRef={token} />
}

function RecoveryForm({ valid, tokenRef }: { valid: boolean; tokenRef: RefObject<string> }) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ResponseData>()
  const pin = usePinCheck()
  async function recover(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || !tokenRef.current || !pin.validate(e.currentTarget)) return
    const data = new FormData(e.currentTarget)
    setBusy(true)
    setResult(undefined)
    const submitted = tokenRef.current
    const response = await sendAdmission('keluarga', {
      action: 'recover',
      token: submitted,
      pin: data.get('pin'),
    })
    if (submitted !== tokenRef.current) return
    setResult(response)
    setBusy(false)
    if (response.ok) {
      tokenRef.current = ''
      if ('BroadcastChannel' in window) {
        const channel = new BroadcastChannel('ppdb-family')
        channel.postMessage('changed')
        channel.close()
      }
    }
  }
  if (!valid || result?.ok)
    return (
      <section className="spmb-surface spmb-recover" role="status">
        {result?.ok ? <CheckCircle2 size={30} /> : <KeyRound size={30} />}
        <h2>{result?.ok ? 'PIN berhasil diperbarui' : 'Tautan tidak lengkap'}</h2>
        <p className="spmb-tip">
          {result?.ok
            ? 'Semua sesi lama berakhir. Masuk kembali dengan nomor pendaftaran dan PIN baru Anda.'
            : 'Buka kembali tautan terbaru dari email panitia atau ajukan pemulihan baru.'}
        </p>
        <Link className="btn primary" href={result?.ok ? '/ppdb/status' : '/ppdb/status#lupa-pin'} replace>
          {result?.ok ? 'Cek status' : 'Ajukan pemulihan'}
        </Link>
      </section>
    )
  return (
    <form
      className="spmb-surface spmb-recover"
      method="post"
      onSubmit={recover}
      onInput={() => setResult(undefined)}
    >
      <h2>Buat PIN baru</h2>
      <p className="spmb-tip">{pinHint} Jangan bagikan PIN kepada siapa pun.</p>
      <fieldset disabled={busy}>
        <div className="spmb-fields">
          <PinInput label="PIN baru" name="pin" id="recover-pin" validate={pin.validate} />
          <PinInput label="Ulangi PIN baru" name="repeat" id="recover-repeat" validate={pin.validate} />
        </div>
        <Notice result={pin.issue ? { ok: false, message: pin.issue } : result} />
        <div className="spmb-actions">
          <button type="submit" className="btn primary" disabled={!pin.ready}>
            {busy ? <ProgressIcon /> : <KeyRound size={17} />}Simpan PIN baru
          </button>
          {result && !result.ok && (
            <Link className="more" href="/ppdb/status#lupa-pin" replace>
              Ajukan pemulihan baru
            </Link>
          )}
        </div>
      </fieldset>
    </form>
  )
}

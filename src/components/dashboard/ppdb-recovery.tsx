'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from 'react'
import { useRouter } from 'next/navigation'
import Link from '@/components/site-link'
import { Check, ChevronDown, Copy, ExternalLink, KeyRound, Mail, RefreshCw, X } from 'lucide-react'
import { dateText } from '@/lib/format'
import { periodTitle, type Period, type Recovery } from '@/lib/ppdb/model'
import { Busy, Feedback } from './common'

type Choice = { item: Recovery; approve: boolean }
type Email = { email: string; subject: string; body: string; message: string }
type Result = { ok: boolean; message: string; status: number }
const timeText = (value: string) => dateText(value, { dateStyle: 'medium', timeStyle: 'short' }) + ' WITA'
const detailUrl = (item: Recovery) => '/dashboard/ppdb/pendaftar/' + item.application_id

function EmailDraft({ draft, close, approved }: { draft: Email; close: () => void; approved: boolean }) {
  const field = useRef<HTMLTextAreaElement>(null)
  const [notice, setNotice] = useState('')
  const href =
    'mailto:' +
    encodeURIComponent(draft.email).replace('%40', '@') +
    '?subject=' +
    encodeURIComponent(draft.subject) +
    '&body=' +
    encodeURIComponent(draft.body)
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft.body)
      setNotice('Pesan disalin. Tempel di email untuk wali terdaftar.')
    } catch {
      field.current?.select()
      setNotice('Teks dipilih. Gunakan perintah Salin di perangkat Anda.')
    }
  }
  return (
    <>
      <p role="status">{draft.message}</p>
      <div className="recovery-recipient">
        <strong>{draft.email}</strong>
        <span>{draft.subject}</span>
      </div>
      <label className="dash-field">
        Isi email
        <textarea rows={5} ref={field} value={draft.body} readOnly spellCheck={false} autoComplete="off" />
      </label>
      <small>
        {approved && 'Tautan berlaku sekali selama 30 menit. '}Pesan akan disembunyikan saat dialog ditutup.
      </small>
      <div className="dash-actions">
        <a className="dash-btn dash-primary" href={href} rel="noreferrer">
          <Mail size={17} />
          Buka aplikasi email
        </a>
        <button type="button" className="dash-btn" onClick={copy}>
          <Copy size={16} />
          Salin pesan
        </button>
        <button type="button" className="dash-btn" onClick={close}>
          Tutup
        </button>
      </div>
      <div role="status">{notice}</div>
    </>
  )
}

function RecoveryDialog({
  choice,
  close,
  refresh,
}: {
  choice: Choice
  close: (outcome?: Result) => void
  refresh: () => void
}) {
  const { item, approve } = choice
  const approved = item.state === 'approved'
  const label = approve
    ? approved
      ? 'Kirim ulang'
      : 'Setujui pemulihan'
    : approved
      ? 'Cabut tautan'
      : 'Tolak permintaan'
  const title = approve ? (approved ? 'Kirim ulang tautan?' : 'Setujui pemulihan PIN?') : label + '?'
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState<Result>()
  const [draft, setDraft] = useState<Email>()
  const reload = error?.status === 409 || error?.status === 0
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [draft])

  useEffect(() => {
    if (!draft) return
    const clear = () => close()
    const timer = window.setTimeout(clear, 30 * 60 * 1000)
    window.addEventListener('pagehide', clear)
    window.addEventListener('pageshow', clear)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pagehide', clear)
      window.removeEventListener('pageshow', clear)
    }
  }, [draft, close])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || reload || (approve && !verified)) return
    setBusy(true)
    setError(undefined)
    try {
      const response = await fetch('/api/ppdb/panitia', {
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: approve ? 'approve_recovery' : 'deny_recovery',
          id: item.id,
          confirmed: true,
        }),
      })
      const { message, manual }: { message: string; manual?: Omit<Email, 'message'> } = await response.json()
      const outcome = { ok: response.ok, status: response.status, message }
      if (!response.ok) {
        setError(outcome)
        if (response.status === 409) refresh()
        return
      }
      refresh()
      if (!manual) {
        close(outcome)
        return
      }
      if (
        manual.email !== item.email ||
        /[\r\n,;<>]/.test(manual.email) ||
        !manual.subject ||
        /[\r\n]/.test(manual.subject) ||
        !manual.body
      ) {
        setError({
          ok: false,
          status: 409,
          message: 'Pesan tidak sesuai dengan data wali. Periksa kembali permintaan.',
        })
        return
      }
      setDraft({ ...manual, message })
    } catch {
      setError({
        ok: false,
        status: 0,
        message: 'Hasil belum dapat dipastikan. Segarkan antrean sebelum mencoba lagi.',
      })
      refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      className="dash-confirm recovery-dialog"
      aria-labelledby="recovery-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) close()
      }}
    >
      <div>
        <header>
          <h2 id="recovery-title">{draft ? 'Kirim email ke wali' : title}</h2>
          <button
            type="button"
            className="dash-icon"
            disabled={busy}
            onClick={() => close()}
            aria-label="Tutup dialog"
          >
            <X size={18} />
          </button>
        </header>
        {draft ? (
          <EmailDraft draft={draft} close={() => close()} approved={approve} />
        ) : (
          <form onSubmit={submit}>
            <div className="recovery-recipient">
              <strong>{item.guardian_name}</strong>
              <span>{item.email}</span>
              <span>{item.code}</span>
            </div>
            {approve ? (
              <>
                <p>
                  {approved && 'Tautan sebelumnya akan dibatalkan. '}Wali dapat membuat PIN baru melalui
                  tautan sekali pakai yang berlaku 30 menit.
                </p>
                <Link
                  className="dash-inline"
                  href={detailUrl(item)}
                  prefetch={false}
                  target="_blank"
                  rel="noreferrer"
                >
                  Lihat kontak wali <ExternalLink size={15} />
                </Link>
                <label className="recovery-check">
                  <input
                    type="checkbox"
                    required
                    checked={verified}
                    disabled={busy}
                    onChange={(event) => setVerified(event.target.checked)}
                  />
                  Saya sudah mengonfirmasi identitas wali melalui kontak yang terdaftar.
                </label>
              </>
            ) : (
              <p>
                {approved
                  ? 'Tautan pemulihan tidak akan bisa digunakan lagi.'
                  : 'Permintaan ini akan ditolak.'}{' '}
                PIN wali tetap sama.
              </p>
            )}
            <Feedback outcome={error} />
            <div className="dash-actions">
              <button className="dash-btn" type="button" disabled={busy} onClick={() => close()}>
                {reload ? 'Kembali ke antrean' : 'Batal'}
              </button>
              {!reload && (
                <button
                  className="dash-btn dash-primary"
                  type="submit"
                  disabled={busy || (approve && !verified)}
                >
                  {busy ? <Busy /> : approve ? <Check size={16} /> : <X size={16} />}
                  {label}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </dialog>
  )
}

export function RecoveryQueue({ entries, periods }: { entries: Recovery[]; periods: Period[] }) {
  const router = useRouter()
  const [refreshing, startTransition] = useTransition()
  const [expanded, setExpanded] = useState<boolean>()
  const [limit, setLimit] = useState(4)
  const [choice, setChoice] = useState<Choice>()
  const [result, setResult] = useState<Result>()
  const pending = entries.filter((r) => r.state === 'pending')
  const approved = entries.filter((r) => r.state === 'approved')
  const open = expanded ?? entries.length > 0
  const refresh = () => startTransition(() => router.refresh())
  const close = useCallback((outcome?: Result) => {
    setChoice(undefined)
    setResult(outcome)
  }, [])

  function choose(item: Recovery, approve: boolean) {
    setResult(undefined)
    setChoice({ item, approve })
  }

  return (
    <section className="dash-panel recovery-queue" id="pemulihan-pin" aria-label="Pemulihan PIN">
      <div className="recovery-top">
        <span className="dash-symbol">
          <KeyRound size={21} />
        </span>
        <h2>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="recovery-entries"
            onClick={() => setExpanded(!open)}
          >
            <span>
              Pemulihan PIN <small>Semua periode</small>
            </span>
            <span className="admission-chip" data-state={pending.length ? 'pending' : undefined}>
              {entries.length
                ? pending.length + ' menunggu · ' + approved.length + ' disetujui'
                : 'Belum ada permintaan'}
            </span>
            <ChevronDown size={19} />
          </button>
        </h2>
        <button
          className="dash-icon"
          type="button"
          aria-label="Segarkan pemulihan PIN"
          disabled={refreshing}
          onClick={refresh}
        >
          {refreshing ? <Busy /> : <RefreshCw size={16} />}
        </button>
      </div>
      <Feedback outcome={result} />
      <div id="recovery-entries" hidden={!open}>
        {!entries.length && <p>Permintaan lupa PIN dari orang tua atau wali akan muncul di sini.</p>}
        {[...pending, ...approved].slice(0, limit).map((item) => {
          const active = item.state === 'approved'
          const period = periods.find((p) => p.id === item.period_id)
          return (
            <article key={item.id} className="recovery-row">
              <div>
                <h3>{item.guardian_name}</h3>
                <span>{item.email}</span>
                <Link
                  className="dash-inline"
                  href={detailUrl(item)}
                  prefetch={false}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="sr-only">Lihat pendaftar </span>
                  {item.code} <ExternalLink size={14} />
                </Link>
              </div>
              <div>
                <span className="admission-chip" data-state={active ? 'valid' : 'pending'}>
                  {active ? 'Disetujui' : 'Menunggu'}
                </span>
                <small>
                  {active && item.expires_at
                    ? 'Berlaku hingga ' + timeText(item.expires_at)
                    : timeText(item.created_at)}
                </small>
                {period && <small>{periodTitle(period)}</small>}
              </div>
              <div className="dash-actions">
                <button
                  type="button"
                  className="dash-btn"
                  disabled={refreshing}
                  onClick={() => choose(item, false)}
                >
                  {active ? 'Cabut' : 'Tolak'}
                </button>
                <button
                  type="button"
                  className="dash-btn dash-primary"
                  disabled={refreshing}
                  onClick={() => choose(item, true)}
                >
                  {active ? 'Kirim ulang' : 'Setujui'}
                </button>
              </div>
            </article>
          )
        })}
        {entries.length > limit && (
          <button type="button" className="dash-inline" onClick={() => setLimit((value) => value + 4)}>
            Tampilkan permintaan lainnya <ChevronDown size={16} />
          </button>
        )}
      </div>
      {choice && <RecoveryDialog choice={choice} close={close} refresh={refresh} />}
    </section>
  )
}

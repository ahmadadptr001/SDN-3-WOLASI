'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FamilyTools } from './family-tools'
import {
  Copy,
  Check,
  CheckCircle2,
  Clock3,
  FileCheck2,
  FileSearch,
  FileText,
  Info,
  LogOut,
  MessageCircleQuestion,
  Phone,
  Printer,
  ShieldCheck,
  RefreshCw,
  Upload,
  Send,
} from 'lucide-react'
import { dateText, tel } from '@/lib/format'
import {
  statuses,
  tracks,
  periodTitle,
  requirementsFor,
  fileLabels,
  canEdit,
  neededDocuments,
  maxFileBytes,
  fileAccept,
  type Details,
} from '@/lib/ppdb/model'
import { FamilySummary, Notice, ProgressIcon, RegistrationProgress } from './fields'
import { PinInput, usePinCheck } from './pin'
import { ForgotPin } from './recovery'
import { sendAdmission, type ResponseData } from './request'

function HelpLink() {
  return (
    <a className="more" href="/kontak?topik=ppdb#pesan" target="_blank" rel="noreferrer">
      <MessageCircleQuestion size={17} />
      Tanya panitia
    </a>
  )
}

export function StatusPortal({ school, phone }: { school: string; phone: string }) {
  const [details, setDetails] = useState<Details>()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ResponseData>()
  const pins = usePinCheck()
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || !pins.validate(e.currentTarget)) return
    const form = new FormData(e.currentTarget)
    const code = String(form.get('code')).trim().toUpperCase()
    setBusy(true)
    setResult(undefined)
    const res = await sendAdmission('keluarga', { action: 'login', code, pin: form.get('pin') })
    pins.reset()
    setBusy(false)
    if (res.ok && res.details) {
      setDetails(res.details)
      window.scrollTo({ top: 0, behavior: 'instant' })
    } else {
      setResult(res)
      const pin = document.getElementById('status-pin') as HTMLInputElement | null
      if (pin) {
        pin.value = ''
        pin.focus()
      }
    }
  }
  if (details)
    return (
      <FamilyPortal
        school={school}
        initial={details}
        onExit={() => {
          setDetails(undefined)
          setResult(undefined)
        }}
      />
    )
  return (
    <div className="spmb-layout spmb-login">
      <div className="spmb-surface spmb-login-main">
        <form method="post" onSubmit={login} onInput={() => setResult(undefined)}>
          <h2>Cek pengajuan</h2>
          <p className="spmb-tip">
            Masukkan nomor pendaftaran dan PIN 8 angka untuk melihat status atau melengkapi berkas.
          </p>
          <label className="spmb-field">
            Nomor pendaftaran
            <input
              required
              name="code"
              id="status-code"
              maxLength={30}
              autoCapitalize="characters"
              autoComplete="username"
              spellCheck={false}
              placeholder="WLS-YYYY-XXXXXXXXXXXX"
              readOnly={busy}
              onBlur={(e) => {
                e.currentTarget.value = e.currentTarget.value.trim().toUpperCase()
              }}
            />
          </label>
          <PinInput
            name="pin"
            id="status-pin"
            label="PIN pribadi"
            autoComplete="current-password"
            readOnly={busy}
            validate={pins.validate}
          />
          <Notice result={result} />
          <button type="submit" disabled={busy || !pins.ready} className="btn primary">
            {busy ? <ProgressIcon /> : <FileSearch size={18} />}Cek status
          </button>
        </form>
        <ForgotPin fromHash disabled={busy} />
      </div>
      <aside className="spmb-side">
        <ShieldCheck size={27} />
        <h2>Lupa nomor pendaftaran?</h2>
        <p>
          Hubungi panitia agar identitas orang tua atau wali dapat diperiksa. Siapkan bukti pendaftaran jika
          tersedia.
        </p>
        <div className="spmb-actions">
          {phone && (
            <a className="more" href={tel(phone)}>
              <Phone size={16} />
              {phone}
            </a>
          )}
          <HelpLink />
        </div>
        <p className="spmb-tip">
          Jangan bagikan PIN. Sesi berakhir setelah 20 menit. Jika memakai perangkat bersama, pilih Keluar
          setelah selesai.
        </p>
      </aside>
    </div>
  )
}

function statusHint({ application: a, period }: Details, editable: boolean) {
  return {
    draft: editable
      ? 'Simpan nomor ini. Lengkapi berkas dan kirim pendaftaran agar panitia dapat memeriksanya.'
      : 'Pendaftaran telah ditutup. Draf Anda belum terkirim. Silakan hubungi panitia.',
    submitted: 'Panitia akan memeriksa pengajuan. Kembali ke halaman ini untuk melihat hasilnya.',
    revision: editable
      ? 'Baca catatan panitia, lengkapi perbaikan, lalu kirim kembali.'
      : 'Masa perbaikan sudah berakhir. Hubungi panitia sekolah.',
    verified: period.announce_on
      ? 'Lihat hasil seleksi mulai ' + dateText(period.announce_on) + '.'
      : 'Berkas sesuai. Silakan tunggu pengumuman sekolah.',
    reserve: 'Anda berada di daftar cadangan. Periksa status secara berkala.',
    accepted:
      'Bawa dokumen asli ke sekolah untuk daftar ulang' +
      (period.enroll_until ? ' paling lambat ' + dateText(period.enroll_until) : ' sesuai jadwal') +
      '.',
    rejected: 'Terima kasih telah mengikuti proses seleksi. Hubungi panitia jika memerlukan penjelasan.',
    enrolled: 'Daftar ulang sudah dikonfirmasi oleh sekolah. Simpan bukti ini.',
    withdrawn: 'Pengajuan ini sudah ditarik dan tidak diproses lebih lanjut.',
  }[a.status]
}

type EndReason = 'expired' | 'pin' | 'offline'
function useFamilySession() {
  const [ended, end] = useState<EndReason>()
  const channel = useRef<BroadcastChannel | null>(null)
  useEffect(() => {
    if (ended) return
    const expire = () => end('expired')
    const ttl = 20 * 60 * 1000
    const until = Date.now() + ttl
    const timer = window.setTimeout(expire, ttl)
    const checkClock = () => {
      if (Date.now() >= until) expire()
    }
    const onReturn = (event: PageTransitionEvent) => {
      if (event.persisted) expire()
    }
    // Invalidate earlier tabs without transmitting a name or registration number.
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('ppdb-family')
      channel.current.onmessage = expire
      channel.current.postMessage('changed')
    }
    document.addEventListener('visibilitychange', checkClock)
    window.addEventListener('pageshow', onReturn)
    window.addEventListener('pagehide', expire)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', checkClock)
      window.removeEventListener('pageshow', onReturn)
      window.removeEventListener('pagehide', expire)
      channel.current?.close()
      channel.current = null
    }
  }, [ended])
  return { ended, end }
}

type PortalProps = { initial: Details; school: string; welcome?: boolean; onExit: () => void }
export function FamilyPortal({ initial, school, welcome, onExit }: PortalProps) {
  const [details, setDetails] = useState(initial)
  const [pending, setPending] = useState<string>()
  const [result, setResult] = useState<ResponseData>()
  const [copied, setCopied] = useState(false)
  const { ended, end } = useFamilySession()
  const busy = Boolean(pending)
  const { application: a, period, documents, history } = details
  const editable = canEdit(details)
  const needed = neededDocuments(details)
  const requirements = requirementsFor(period, a.track)
  const deadline = a.status === 'draft' ? period.closes_on : period.correct_until
  const revisionNote =
    a.status === 'revision' && history.find((event) => event.status === 'revision' && event.note)?.note
  const positive = ['accepted', 'verified', 'enrolled'].includes(a.status)
  const StatusIcon = positive
    ? CheckCircle2
    : a.status === 'draft'
      ? FileText
      : ['submitted', 'reserve'].includes(a.status)
        ? Clock3
        : Info
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(a.code)
      setCopied(true)
    } catch {
      setResult({ ok: false, status: 400, message: 'Pilih nomor pendaftaran dan salin secara manual.' })
    }
  }
  async function run(data: Record<string, unknown> | FormData) {
    if (busy || ended) return
    const upload = data instanceof FormData
    const action = upload ? 'upload:' + data.get('kind') : String(data.action)
    setPending(action)
    setResult(undefined)
    const res = await sendAdmission(upload ? 'unggah' : 'keluarga', data)
    setPending(undefined)
    if (action === 'logout') {
      if (res.ok || res.status === 401) onExit()
      else end('offline')
      return res
    }
    if ([401, 403].includes(res.status) || (res.details && res.details.application.id !== a.id)) {
      end('expired')
      return
    }
    if (action === 'pin' && res.ok) end('pin')
    if (res.ok && res.details) setDetails(res.details)
    if (res.ok || !['pin', 'withdraw', 'family'].includes(action)) setResult(res)
    if (res.ok && (action === 'submit' || action === 'withdraw'))
      window.scrollTo({ top: 0, behavior: 'instant' })
    return res
  }
  function upload(kind: string, file?: File) {
    if (!file || busy) return
    if (!file.size || file.size > maxFileBytes) {
      setResult({
        ok: false,
        status: 413,
        message: 'Pilih berkas yang tidak kosong dengan ukuran hingga 4 MB.',
      })
      return
    }
    if (file.type && !fileAccept.split(',').includes(file.type)) {
      setResult({ ok: false, status: 415, message: 'Pilih berkas PDF atau foto JPG, PNG, atau WebP.' })
      return
    }
    const form = new FormData()
    form.set('id', a.id)
    form.set('revision', String(a.revision))
    form.set('kind', kind)
    form.set('file', file)
    void run(form)
  }
  if (ended)
    return (
      <section className="spmb-surface" role="status">
        <h2>
          {ended === 'pin'
            ? 'PIN diperbarui'
            : ended === 'offline'
              ? 'Data disembunyikan'
              : 'Sesi telah berakhir'}
        </h2>
        <p className="spmb-tip">
          {ended === 'offline'
            ? 'Koneksi terputus saat keluar. Tutup tab ini jika menggunakan perangkat bersama.'
            : 'Masuk kembali menggunakan nomor pendaftaran dan PIN ' + (ended === 'pin' ? 'baru.' : 'Anda.')}
        </p>
        <button type="button" className="btn primary" onClick={onExit}>
          Masuk kembali
        </button>
      </section>
    )
  return (
    <div className="spmb-account">
      {welcome && a.status === 'draft' && <RegistrationProgress step={3} />}
      <section className="spmb-surface spmb-proof">
        <div className="spmb-proof-head">
          <div>
            <strong>{school}</strong>
            <p>Kelas I · {periodTitle(period)}</p>
          </div>
          <button
            type="button"
            className="more"
            onClick={() => run({ action: 'logout', id: a.id })}
            disabled={busy}
          >
            <LogOut size={16} />
            Keluar
          </button>
        </div>
        <div className="spmb-status-grid">
          <div className="spmb-status">
            <h2 data-positive={positive} aria-live="polite">
              <StatusIcon size={25} />
              {welcome && a.status === 'draft' ? 'Draf tersimpan' : statuses[a.status]}
            </h2>
            <p>
              <strong>{a.child_name}</strong> · Jalur {tracks[a.track]}
            </p>
            <p className="spmb-tip">{statusHint(details, editable)}</p>
            {a.submitted_at && (
              <small>
                Dikirim pada {dateText(a.submitted_at, { dateStyle: 'long', timeStyle: 'short' })} WITA
              </small>
            )}
          </div>
          <div className="spmb-ticket">
            <p>Nomor pendaftaran</p>
            <div className="spmb-code">
              <strong className="spmb-number">{a.code}</strong>
              <button type="button" className="more" onClick={copyCode} aria-label="Salin nomor">
                {copied ? <Check size={17} /> : <Copy size={16} />}
              </button>
              <span className="sr-only" role="status">
                {copied && 'Nomor disalin'}
              </span>
            </div>
            <div className="spmb-actions">
              <button className="btn secondary" type="button" onClick={() => window.print()}>
                <Printer size={17} />
                {a.submitted_at ? 'Cetak bukti' : 'Cetak nomor'}
              </button>
              <button
                className="more"
                type="button"
                disabled={busy}
                onClick={() => run({ action: 'session', id: a.id })}
              >
                {pending === 'session' ? <ProgressIcon /> : <RefreshCw size={16} />}Perbarui status
              </button>
            </div>
          </div>
        </div>
        {a.status === 'accepted' && period.instructions && (
          <p className="spmb-instructions">{period.instructions}</p>
        )}
        {revisionNote && (
          <p className="spmb-instructions">
            <strong>Catatan panitia</strong>
            {revisionNote}
          </p>
        )}
      </section>
      <Notice result={result} />
      <div className="spmb-layout">
        <div className="spmb-surface">
          <h2>Berkas pendaftaran</h2>
          {editable && (
            <>
              <p className="spmb-tip">
                Unggah PDF atau foto JPG, PNG, atau WebP hingga 4 MB per berkas. Batas {dateText(deadline)}{' '}
                WITA.
              </p>
              <div className="spmb-progress-count" role="status">
                <FileCheck2 size={17} />
                {requirements.length - needed.length} dari {requirements.length} berkas siap dikirim
              </div>
            </>
          )}
          {requirements.map((r) => {
            const doc = documents.find((d) => d.kind === r.key)
            const uploading = pending === 'upload:' + r.key
            return (
              <div className="spmb-file" key={r.key}>
                <div>
                  <strong>{r.label}</strong>
                  <span data-file-state={doc?.status}>
                    {doc
                      ? (doc.status === 'pending' ? 'Terunggah' : fileLabels[doc.status]) +
                        ' · ' +
                        (doc.mime === 'application/pdf' ? 'PDF' : 'Foto') +
                        ' · ' +
                        Math.ceil(doc.size_bytes / 1024) +
                        ' KB'
                      : 'Belum diunggah'}
                  </span>
                </div>
                {editable && doc?.status !== 'valid' && (
                  <label className="spmb-upload">
                    <input
                      aria-label={r.label}
                      type="file"
                      disabled={busy}
                      accept={fileAccept}
                      onChange={(e) => {
                        upload(r.key, e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                    {uploading ? (
                      <>
                        <ProgressIcon />
                        Mengunggah…
                      </>
                    ) : (
                      <>
                        <Upload size={16} />
                        {doc ? 'Ganti berkas' : 'Unggah berkas'}
                      </>
                    )}
                  </label>
                )}
                {doc?.note && <p>{doc.note}</p>}
              </div>
            )
          })}
          {editable && (
            <button
              type="button"
              className="btn primary"
              disabled={busy || needed.length > 0}
              onClick={() => {
                if (confirm('Kirim data dan berkas untuk diperiksa panitia?'))
                  void run({ id: a.id, revision: a.revision, action: 'submit', confirm: true })
              }}
            >
              {pending === 'submit' ? <ProgressIcon /> : <Send size={16} />}
              {a.status === 'draft' ? 'Kirim pendaftaran' : 'Kirim perbaikan'}
            </button>
          )}
          <h3>Data pendaftar</h3>
          <FamilySummary family={a} track={a.track} />
          <FamilyTools key={a.revision} details={details} run={run} busy={busy} editable={editable} />
        </div>
        <aside className="spmb-side spmb-history">
          <h2>Riwayat pengajuan</h2>
          <ol>
            {history.map((event) => (
              <li key={event.id}>
                <strong>{event.action}</strong>
                {event.note && event.note !== revisionNote && <p>{event.note}</p>}
                <small>{dateText(event.created_at, { dateStyle: 'medium', timeStyle: 'short' })} WITA</small>
              </li>
            ))}
            <li>
              <strong>Draf dibuat</strong>
              <small>{dateText(a.created_at, { dateStyle: 'medium', timeStyle: 'short' })} WITA</small>
            </li>
          </ol>
          <HelpLink />
        </aside>
      </div>
    </div>
  )
}

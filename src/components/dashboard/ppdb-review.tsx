'use client'

import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Link from '@/components/site-link'
import { useRouter } from 'next/navigation'
import Image from '@/components/site-image'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  Clock3,
  Download,
  ExternalLink,
  FileText,
  FolderLock,
  History,
  Image as Picture,
  LockKeyhole,
  MailPlus,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { dateToday } from '@/lib/dashboard/catalog'
import { dateText } from '@/lib/format'
import {
  decisionLabel,
  fileLabels,
  julyText,
  periodTitle,
  requirementsFor,
  statuses,
  tracks,
  type AdmissionDocument,
  type Decision,
  type Details,
  type Status,
} from '@/lib/ppdb/model'
import { sendAdmission, type ResponseData } from '../ppdb/request'
import { Busy, Feedback } from './common'
import { flash } from './request'
import '@/app/dashboard/ppdb-review.css'

type Command = Decision | 'purge' | 'link_email'
type Popup = { action: 'review'; document: AdmissionDocument; label: string } | { action: Command }
type ReviewProps = { initial: Details; admin: boolean }
const titles = { ...decisionLabel, link_email: 'Tambahkan email wali', purge: 'Hapus arsip' }
const descriptions: Record<Command, string> = {
  return: 'Keluarga dapat memperbarui data dan mengunggah kembali berkas yang perlu diperbaiki.',
  verify: 'Identitas dan seluruh berkas telah diperiksa. Pengajuan siap untuk tahap seleksi.',
  accept:
    'Keputusan ini akan mengisi satu kursi. Keluarga dapat melihat petunjuk daftar ulang saat hasil diumumkan.',
  reserve: 'Calon murid masuk daftar cadangan dan dapat diterima saat tersedia kursi.',
  reject: 'Sampaikan alasan keputusan dengan jelas dan santun kepada keluarga.',
  enroll: 'Catat daftar ulang setelah keluarga menunjukkan dokumen asli kepada panitia.',
  reopen:
    'Pengajuan kembali ke tahap verifikasi. Keputusan sebelumnya dibatalkan dan kursi yang sudah terisi akan dilepas.',
  cancel:
    'Pengajuan akan ditarik dari seleksi. Kursi yang sudah terisi akan dilepas. Tindakan ini tidak dapat dibatalkan.',
  link_email:
    'Hubungi wali melalui nomor yang terdaftar. Email ini akan digunakan untuk pemulihan PIN dan tidak bisa diubah setelah disimpan.',
  purge:
    'Data calon murid, riwayat, dan berkas pendaftaran akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.',
}
const confirmations: Record<Command, string> = {
  return: 'Saya sudah memeriksa rincian perbaikan yang akan diterima keluarga.',
  verify: 'Saya sudah mencocokkan data calon murid dengan berkas persyaratan.',
  accept: 'Keputusan ini sesuai dengan penetapan sekolah.',
  reserve: 'Keputusan ini sesuai dengan penetapan sekolah.',
  reject: 'Keputusan ini sesuai dengan penetapan sekolah.',
  enroll: 'Saya sudah memeriksa dokumen asli dan memastikan semuanya sesuai.',
  reopen: 'Saya berwenang membatalkan keputusan dan membuka kembali pengajuan ini.',
  cancel: 'Saya sudah mengonfirmasi alasan pembatalan dengan pihak terkait.',
  link_email: 'Saya sudah memastikan identitas wali dan alamat emailnya melalui nomor terdaftar.',
  purge: 'Penghapusan ini sudah disetujui dan sesuai dengan kebijakan arsip sekolah.',
}
const decisions: Record<Status, Decision[]> = {
  draft: [],
  submitted: ['verify', 'return'],
  revision: [],
  verified: ['accept', 'reserve', 'reject'],
  reserve: ['accept', 'reject'],
  accepted: ['enroll'],
  rejected: [],
  enrolled: [],
  withdrawn: [],
}
const when = (date: string) => dateText(date, { dateStyle: 'medium', timeStyle: 'short' }) + ' WITA'
const fileInfo = (doc: AdmissionDocument) =>
  (doc.mime === 'application/pdf' ? 'PDF' : 'Foto') + ' · ' + Math.ceil(doc.size_bytes / 1024) + ' KB'

function ReviewDialog({
  children,
  title,
  close,
  busy,
  wide = false,
}: {
  children: ReactNode
  title: string
  close: () => void
  busy: boolean
  wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      className={'review-dialog' + (wide ? ' review-wide' : '')}
      ref={dialog}
      aria-labelledby="review-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="review-dialog-heading">
        <h2 id="review-title">{title}</h2>
        <button type="button" onClick={close} disabled={busy} className="dash-icon" aria-label="Tutup dialog">
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  )
}

function FilePreview({ document: doc, label }: { document: AdmissionDocument; label: string }) {
  const pdf = doc.mime === 'application/pdf'
  const [failed, setFailed] = useState(false)
  const url = '/api/ppdb/berkas/' + doc.id
  return (
    <div className="review-preview">
      {!pdf && !failed && (
        <Image src={url} unoptimized alt={label} width={900} height={680} onError={() => setFailed(true)} />
      )}
      {failed && <p role="alert">Foto belum bisa dimuat. Periksa koneksi dan sesi Anda.</p>}
      <div>
        <strong>{fileInfo(doc)}</strong>
        {pdf ? (
          <a href={url} download className="dash-inline">
            <Download size={16} />
            Unduh PDF
          </a>
        ) : (
          <a className="dash-inline" href={url} target="_blank" rel="noreferrer">
            Lihat ukuran penuh
            <ExternalLink size={15} />
          </a>
        )}
      </div>
      <small>
        <LockKeyhole size={14} />
        {pdf
          ? 'Hapus salinan di perangkat setelah pemeriksaan.'
          : 'Berkas privat. Hanya untuk pemeriksaan panitia.'}
      </small>
    </div>
  )
}

function ActionDialog({
  popup,
  details,
  onClose,
  onSaved,
  back,
}: {
  popup: Popup
  details: Details
  onClose: () => void
  onSaved: (details: Details, message: string) => void
  back: string
}) {
  const router = useRouter()
  const { application: a, period } = details
  const { action } = popup
  const doc = popup.action === 'review' ? popup.document : null
  const [status, setStatus] = useState(doc?.status ?? 'pending')
  const [note, setNote] = useState(doc?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ResponseData>()
  const [email, setEmail] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const privateAction = action === 'purge' || action === 'link_email'
  const viewing = doc && a.status !== 'submitted'
  const requiresNote = ['return', 'reopen', 'reject', 'cancel'].includes(action) || status === 'invalid'
  const invalidNote = requiresNote && note.trim().length < 5
  const incomplete =
    action === 'review' ? status === 'pending' : !confirmed || (action === 'link_email' && !email.trim())
  const submitLabel = action === 'review' ? 'Simpan pemeriksaan' : titles[action]
  const refresh = () => window.location.reload()

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || viewing || invalidNote || incomplete) return
    setError(undefined)
    setBusy(true)
    const data = doc
      ? { file: doc.id, status, note: note.trim() }
      : action === 'link_email'
        ? { confirmed, email: email.trim().toLowerCase() }
        : action === 'purge'
          ? { confirmed }
          : { confirmed, note: note.trim() }
    const outcome = await sendAdmission('panitia', { ...data, id: a.id, revision: a.revision, action })
    if (outcome.ok) {
      if (action === 'purge') {
        flash(outcome.message)
        router.replace(back)
        router.refresh()
        return
      }
      if (outcome.details) {
        onSaved(outcome.details, outcome.message)
        return
      }
    }
    setBusy(false)
    setError(
      outcome.ok
        ? { ok: false, status: 409, message: 'Muat ulang halaman untuk memeriksa hasilnya.' }
        : outcome,
    )
  }

  return (
    <ReviewDialog
      title={popup.action === 'review' ? popup.label : titles[popup.action]}
      wide={doc?.mime === 'image/webp'}
      close={onClose}
      busy={busy}
    >
      <form className="review-dialog-body" onSubmit={submit}>
        {doc && <FilePreview document={doc} label={popup.action === 'review' ? popup.label : 'Dokumen'} />}
        {doc && viewing ? (
          <>
            <p>{fileLabels[doc.status]}</p>
            {doc.note && <p>{doc.note}</p>}
            <button type="button" className="dash-btn" onClick={onClose}>
              Tutup berkas
            </button>
          </>
        ) : (
          <>
            <fieldset disabled={busy}>
              {action === 'review' ? (
                <>
                  <legend>Hasil pemeriksaan</legend>
                  <div className="review-choices">
                    {(['valid', 'invalid'] as const).map((option) => (
                      <label key={option} data-state={option}>
                        <input
                          type="radio"
                          name="status"
                          value={option}
                          checked={status === option}
                          required
                          onChange={() => setStatus(option)}
                        />
                        {fileLabels[option]}
                      </label>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <strong>
                    {a.child_name} · {a.code}
                  </strong>
                  <p>{descriptions[action]}</p>
                  {action === 'return' && <p>Batas perbaikan pada {dateText(period.correct_until)} WITA.</p>}
                </>
              )}
              {action === 'link_email' && (
                <label className="dash-field">
                  Email wali
                  <input
                    name="email"
                    type="email"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    maxLength={254}
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      setConfirmed(false)
                    }}
                  />
                  <small>
                    {a.guardian_name} · +{a.phone}
                  </small>
                </label>
              )}
              {!privateAction && (
                <label className="dash-field">
                  {requiresNote ? 'Alasan untuk keluarga' : 'Catatan untuk keluarga (opsional)'}
                  <textarea
                    maxLength={600}
                    minLength={requiresNote ? 5 : undefined}
                    required={requiresNote}
                    value={note}
                    rows={3}
                    name="note"
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      requiresNote
                        ? 'Jelaskan hal yang perlu diketahui keluarga.'
                        : 'Tambahkan arahan bila perlu.'
                    }
                  />
                  <small>
                    {requiresNote ? 'Minimal 5 karakter. ' : ''}Hindari nomor identitas dan data sensitif.
                  </small>
                </label>
              )}
              {action !== 'review' && (
                <label className="review-confirm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    required
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  {confirmations[action]}
                </label>
              )}
            </fieldset>
            {error && <Feedback outcome={error} />}
            <div className="dash-actions">
              <button type="button" className="dash-btn" disabled={busy} onClick={onClose}>
                Batal
              </button>
              {error?.status === 409 || error?.status === 0 ? (
                <button type="button" className="dash-btn dash-primary" onClick={refresh}>
                  <RefreshCw size={16} />
                  Muat ulang
                </button>
              ) : (
                <button
                  className="dash-btn dash-primary"
                  type="submit"
                  disabled={busy || invalidNote || incomplete}
                >
                  {busy ? <Busy /> : <Check size={16} />}
                  {busy ? 'Menyimpan…' : submitLabel}
                </button>
              )}
            </div>
          </>
        )}
      </form>
    </ReviewDialog>
  )
}

function SubmissionData({ details, linkEmail }: { details: Details; linkEmail: () => void }) {
  const { application: a, period } = details
  return (
    <section className="dash-panel review-identity">
      <h2>
        <UserRound size={20} />
        Data pendaftar
      </h2>
      <dl className="review-data">
        <div>
          <dt>Tempat, tanggal lahir</dt>
          <dd>
            {a.birth_place}, {dateText(a.birth_date)}
          </dd>
        </div>
        <div>
          <dt>Usia saat masuk</dt>
          <dd>{julyText(a.birth_date, period.year)}</dd>
        </div>
        <div>
          <dt>Jenis kelamin</dt>
          <dd>{a.gender === 'L' ? 'Laki-laki' : a.gender === 'P' ? 'Perempuan' : 'Belum diisi'}</dd>
        </div>
        <div>
          <dt>Jalur penerimaan</dt>
          <dd>{tracks[a.track]}</dd>
        </div>
        <div className="review-address">
          <dt>Alamat domisili</dt>
          <dd>{a.address}</dd>
        </div>
        <div>
          <dt>Orang tua atau wali</dt>
          <dd>
            {a.guardian_name} ({a.relationship})
          </dd>
        </div>
        <div>
          <dt>Telepon wali</dt>
          <dd>
            <a href={'tel:+' + a.phone}>
              <Phone size={15} />+{a.phone}
            </a>
          </dd>
        </div>
        <div className="review-address">
          <dt>Email wali</dt>
          <dd>
            {a.email || (
              <button type="button" className="dash-inline" onClick={linkEmail}>
                <MailPlus size={16} />
                {titles.link_email}
              </button>
            )}
          </dd>
        </div>
      </dl>
      <p>
        <ShieldCheck size={16} />
        Persetujuan wali tercatat pada {when(a.consented_at)}
      </p>
    </section>
  )
}

function ReviewHistory({ details }: { details: Details }) {
  return (
    <section className="dash-panel review-history">
      <h2>
        <History size={20} />
        Riwayat pengajuan
      </h2>
      <ol>
        {details.history.map((event) => (
          <li key={event.id}>
            <strong>{event.action}</strong>
            {event.note && <p>{event.note}</p>}
            <small>
              {event.actor && event.actor + ' · '}
              {when(event.created_at)}
            </small>
          </li>
        ))}
        <li>
          <strong>Draf dibuat</strong>
          <small>{when(details.application.created_at)}</small>
        </li>
      </ol>
    </section>
  )
}

function ReviewBody({ initial, admin }: ReviewProps) {
  const [details, setDetails] = useState(initial)
  const [popup, setPopup] = useState<Popup>()
  const [message, setMessage] = useState('')
  const { application: a, period, documents } = details
  const back = '/dashboard/ppdb?periode=' + period.id
  const today = dateToday()
  const requirements = requirementsFor(period, a.track)
  const approved = requirements.filter((req) =>
    documents.some((d) => d.kind === req.key && d.status === 'valid'),
  ).length
  const complete = approved === requirements.length && approved > 0
  const canReturn = today <= period.correct_until
  const announced = !period.announce_on || today >= period.announce_on
  const canEnroll = announced && (!period.enroll_until || today <= period.enroll_until)
  const canCancel = !['draft', 'withdrawn', 'rejected', 'enrolled'].includes(a.status)
  const canReopen = admin && ['verified', 'accepted', 'rejected', 'reserve', 'enrolled'].includes(a.status)
  const canPurge =
    admin &&
    (a.status === 'draft' ||
      a.status === 'withdrawn' ||
      (['rejected', 'enrolled'].includes(a.status) &&
        !period.enabled &&
        today > (period.enroll_until || period.announce_on || period.correct_until)))
  const stateCopy: Record<Status, string> = {
    draft: 'Keluarga masih melengkapi pengajuan. Verifikasi tersedia setelah berkas dikirim.',
    submitted: complete
      ? 'Semua berkas sesuai. Selesaikan verifikasi untuk mencatat hasil seleksi.'
      : 'Periksa setiap berkas. Jika ada kesalahan, sertakan catatan lalu minta perbaikan.',
    revision:
      'Menunggu pengiriman ulang dari keluarga. Batas perbaikan pada ' +
      dateText(period.correct_until) +
      ' WITA.',
    verified: 'Semua berkas terverifikasi. Catat keputusan sesuai hasil penetapan sekolah.',
    reserve: 'Murid dapat diterima jika tersedia kursi dan sekolah sudah menetapkan keputusan.',
    accepted: 'Periksa dokumen asli sebelum mengonfirmasi daftar ulang.',
    rejected: 'Keputusan sudah dicatat. Periksa alasan dan waktu keputusan di riwayat.',
    withdrawn: 'Pengajuan ini sudah ditarik dan tidak lagi mengikuti seleksi.',
    enrolled: 'Pemeriksaan dokumen asli dan daftar ulang telah selesai.',
  }
  function open(next: Popup) {
    setPopup(next)
    setMessage('')
  }
  function save(next: Details, text: string) {
    setDetails(next)
    setMessage(text)
    setPopup(undefined)
  }
  return (
    <div className="admissions ppdb-review">
      <Link href={back} className="dash-return" prefetch={false}>
        <ChevronLeft size={16} />
        Penerimaan murid
      </Link>
      <div className="dash-head">
        <div>
          <h1>{a.child_name}</h1>
          <p>
            {a.code} · {periodTitle(period)}
          </p>
        </div>
        <span className="admission-chip" data-state={a.status}>
          {statuses[a.status]}
        </span>
      </div>
      <div role="status" className="review-message">
        {message && (
          <>
            <CircleCheck size={16} />
            {message}
            <button className="dash-icon" aria-label="Tutup pemberitahuan" onClick={() => setMessage('')}>
              <X size={16} />
            </button>
          </>
        )}
      </div>
      <div className="review-layout">
        <div className="review-main">
          <SubmissionData details={details} linkEmail={() => open({ action: 'link_email' })} />
          <section className="dash-panel review-files">
            <div className="review-files-heading">
              <h2>
                <FolderLock size={20} />
                Berkas pendaftaran
              </h2>
              <span>
                {approved} dari {requirements.length} sesuai
              </span>
            </div>
            <progress max={requirements.length || 1} value={approved} aria-label="Berkas sesuai" />
            {requirements.map((req) => {
              const doc = documents.find((d) => d.kind === req.key)
              const Icon = doc?.mime === 'image/webp' ? Picture : FileText
              const ResultIcon =
                doc?.status === 'valid' ? CircleCheck : doc?.status === 'invalid' ? CircleAlert : Clock3
              return (
                <article className="review-file" key={req.key}>
                  <span className="review-file-icon">
                    <Icon size={20} />
                  </span>
                  <div>
                    <h3>{req.label}</h3>
                    {doc && <small>{fileInfo(doc)}</small>}
                    <span className="review-file-status" data-state={doc?.status}>
                      <ResultIcon size={14} />
                      {doc ? fileLabels[doc.status] : 'Belum diunggah'}
                    </span>
                    {doc?.note && <p>{doc.note}</p>}
                  </div>
                  {doc && (
                    <button
                      type="button"
                      className="dash-btn"
                      aria-label={
                        (a.status === 'submitted' ? 'Periksa berkas ' : 'Lihat berkas ') + req.label
                      }
                      onClick={() => open({ action: 'review', label: req.label, document: doc })}
                    >
                      {a.status === 'submitted' ? 'Periksa berkas' : 'Lihat berkas'}
                    </button>
                  )}
                </article>
              )
            })}
            <p className="review-private">
              <LockKeyhole size={15} />
              Akses berkas terbatas untuk panitia penerimaan.
            </p>
          </section>
        </div>
        <div className="review-side">
          <section className="dash-panel review-actions">
            <h2>
              <ClipboardCheck size={20} />
              Tindak lanjut
            </h2>
            <p>{stateCopy[a.status]}</p>
            <dl>
              {a.submitted_at && (
                <div>
                  <dt>Dikirim</dt>
                  <dd>{when(a.submitted_at)}</dd>
                </div>
              )}
              {period.announce_on && (
                <div>
                  <dt>Pengumuman</dt>
                  <dd>{dateText(period.announce_on)}</dd>
                </div>
              )}
              {period.enroll_until && (
                <div>
                  <dt>Batas daftar ulang</dt>
                  <dd>{dateText(period.enroll_until)}</dd>
                </div>
              )}
            </dl>
            {!announced && ['verified', 'accepted', 'reserve', 'rejected'].includes(a.status) && (
              <p className="review-alert">
                Keluarga baru dapat melihat hasil seleksi pada tanggal pengumuman.
              </p>
            )}
            {((a.status === 'submitted' && !canReturn) ||
              (a.status === 'accepted' && announced && !canEnroll)) && (
              <p className="review-alert">
                Batas {a.status === 'accepted' ? 'daftar ulang' : 'perbaikan'} sudah lewat.{' '}
                <Link href={'/dashboard/ppdb/periode/' + period.id} prefetch={false}>
                  Periksa jadwal
                </Link>
              </p>
            )}
            {decisions[a.status].map((action) => {
              const blocked =
                (action === 'verify' && !complete) ||
                (action === 'return' && !canReturn) ||
                (action === 'enroll' && !canEnroll)
              const primary =
                action === 'accept' ||
                (action === 'verify' && complete) ||
                (action === 'return' && !complete) ||
                action === 'enroll'
              return (
                <button
                  key={action}
                  type="button"
                  disabled={blocked}
                  className={'dash-btn' + (primary ? ' dash-primary' : '')}
                  onClick={() => open({ action })}
                >
                  {decisionLabel[action]}
                </button>
              )
            })}
            {(canCancel || canReopen || canPurge) && (
              <details className="review-controls">
                <summary>
                  Tindakan lainnya
                  <ChevronDown size={16} />
                </summary>
                {canReopen && (
                  <button type="button" onClick={() => open({ action: 'reopen' })}>
                    <RotateCcw size={16} />
                    {titles.reopen}
                  </button>
                )}
                {canCancel && (
                  <button type="button" onClick={() => open({ action: 'cancel' })}>
                    <X size={16} />
                    {titles.cancel}
                  </button>
                )}
                {canPurge && (
                  <button type="button" onClick={() => open({ action: 'purge' })}>
                    <Trash2 size={16} />
                    {titles.purge}
                  </button>
                )}
              </details>
            )}
          </section>
          <ReviewHistory details={details} />
        </div>
      </div>
      {popup && (
        <ActionDialog
          popup={popup}
          details={details}
          back={back}
          onClose={() => setPopup(undefined)}
          onSaved={save}
        />
      )}
    </div>
  )
}

export function ApplicationReview({ initial, admin }: ReviewProps) {
  return (
    <ReviewBody
      key={initial.application.id + '-' + initial.application.revision}
      initial={initial}
      admin={admin}
    />
  )
}

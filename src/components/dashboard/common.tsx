'use client'
import { useId, useRef, useState, type ReactNode, type InputHTMLAttributes } from 'react'
import { AlertCircle, CheckCircle2, Eye, EyeOff, LoaderCircle, ShieldAlert } from 'lucide-react'
import type { Outcome } from './request'

export function Feedback({ outcome }: { outcome?: Pick<Outcome, 'ok' | 'message' | 'status'> | null }) {
  if (!outcome) return null
  const Icon = outcome.ok ? CheckCircle2 : AlertCircle
  return (
    <div
      className={'dash-feedback ' + (outcome.ok ? 'okay' : 'issue')}
      role={outcome.ok ? 'status' : 'alert'}
    >
      <Icon size={18} />
      <div>
        {outcome.message}
        {outcome.status === 401 && location.pathname !== '/login' && (
          <>
            {' '}
            <a href="/login" target="_blank" rel="noreferrer">
              Masuk kembali
            </a>
          </>
        )}
      </div>
    </div>
  )
}
export function Busy() {
  return <LoaderCircle className="dash-spin" size={18} aria-label="Memproses" />
}
export function Password({
  label,
  hint,
  ...props
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [reveal, setReveal] = useState(false)
  const uid = useId(),
    id = props.id || uid
  return (
    <div className="dash-field">
      <label htmlFor={id}>{label}</label>
      <div className="dash-password">
        <input
          {...props}
          id={id}
          type={reveal ? 'text' : 'password'}
          aria-describedby={hint ? id + '-hint' : undefined}
        />
        <button
          type="button"
          aria-label={(reveal ? 'Sembunyikan ' : 'Tampilkan ') + label.toLowerCase()}
          aria-pressed={reveal}
          onClick={() => setReveal((value) => !value)}
        >
          {reveal ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {hint && <small id={id + '-hint'}>{hint}</small>}
    </div>
  )
}
export function Confirmation({
  trigger,
  title,
  body,
  action,
  onConfirm,
  disabled = false,
  positive = false,
  className = 'dash-trigger',
}: {
  trigger: ReactNode
  title: string
  body: string
  action: string
  onConfirm: () => void
  disabled?: boolean
  positive?: boolean
  className?: string
}) {
  const popup = useRef<HTMLDialogElement>(null)
  const id = useId()
  return (
    <>
      <button
        className={className}
        type="button"
        aria-label={title}
        title={title}
        disabled={disabled}
        onClick={() => popup.current?.showModal()}
      >
        {trigger}
      </button>
      <dialog
        className="dash-confirm"
        ref={popup}
        aria-labelledby={id}
        onClick={(e) => {
          if (e.target === popup.current) popup.current.close()
        }}
      >
        <div>
          <span className="dash-symbol">
            <ShieldAlert size={23} />
          </span>
          <h2 id={id}>{title}</h2>
          <p>{body}</p>
          <div className="dash-actions">
            <button type="button" onClick={() => popup.current?.close()} className="dash-btn">
              Batal
            </button>
            <button
              type="button"
              className={'dash-btn ' + (positive ? 'dash-positive' : 'dash-primary')}
              onClick={() => {
                popup.current?.close()
                onConfirm()
              }}
            >
              {action}
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}

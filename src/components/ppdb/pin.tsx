import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

const digits = /^[0-9]{8}$/
export const pinHint = 'Gunakan tepat 8 angka. Hindari urutan angka atau angka yang sama semua.'

function checkGroup(form: HTMLFormElement) {
  const inputs = Array.from(form.querySelectorAll<HTMLInputElement>('.spmb-secret input'))
  const ready = inputs.length > 0 && inputs.every((input) => digits.test(input.value) && input.validity.valid)
  const values = new FormData(form)
  const current = String(values.get('pin') || '')
  if (values.has('repeat') && digits.test(current)) {
    if (
      /^(\d)\1+$/.test(current) ||
      '01234567890123456789'.includes(current) ||
      '98765432109876543210'.includes(current)
    )
      return { ready: false, issue: 'Pilih PIN yang tidak berurutan dan tidak sama semua.' }
    if (current === values.get('previous'))
      return { ready: false, issue: 'Gunakan PIN yang berbeda dari PIN lama.' }
    const repeat = String(values.get('repeat') || '')
    if (digits.test(repeat) && current !== repeat)
      return { ready: false, issue: 'Kedua PIN belum sama. Periksa kembali PIN Anda.' }
  }
  return { ready, issue: '' }
}

// Hanya simpan hasil validasi di React. Angka PIN tetap di dalam kolom formulir.
export function usePinCheck() {
  const [check, setCheck] = useState({ ready: false, issue: '' })
  function validate(form: HTMLFormElement) {
    const next = checkGroup(form)
    setCheck(next)
    return next.ready
  }
  function reset() {
    setCheck({ ready: false, issue: '' })
  }
  return { ...check, validate, reset }
}

type Props = {
  id: string
  name: 'pin' | 'previous' | 'repeat'
  label: string
  hint?: string
  autoComplete?: 'new-password' | 'current-password'
  readOnly?: boolean
  validate: (form: HTMLFormElement) => boolean
}

export function PinInput({ label, hint, validate, autoComplete = 'new-password', ...props }: Props) {
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  function update(input: HTMLInputElement, message = '') {
    input.setCustomValidity(message)
    setError(message)
    if (input.form) validate(input.form)
  }
  function accepts(input: HTMLInputElement, text: string) {
    if (input.readOnly || input.disabled) return false
    const selected = (input.selectionEnd ?? 0) - (input.selectionStart ?? 0)
    if (!/^[0-9]+$/.test(text)) {
      update(input, 'PIN hanya boleh berisi angka 0 hingga 9.')
      return false
    }
    if (input.value.length - selected + text.length > 8) {
      update(input, 'Batas PIN 8 angka. Periksa dan ketik ulang PIN Anda.')
      return false
    }
    return true
  }
  return (
    <div className="spmb-field">
      <label htmlFor={props.id}>{label}</label>
      <div
        className="spmb-secret"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setShow(false)
        }}
      >
        <input
          {...props}
          type={show ? 'text' : 'password'}
          inputMode="numeric"
          spellCheck={false}
          required
          minLength={8}
          maxLength={8}
          pattern="[0-9]{8}"
          title="Masukkan tepat 8 angka"
          placeholder="8 angka"
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? props.id + '-hint' : undefined}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return
            if (!accepts(e.currentTarget, e.key)) e.preventDefault()
          }}
          onBeforeInput={(e) => {
            const data = e.data
            if (data && !accepts(e.currentTarget, data)) e.preventDefault()
          }}
          onPaste={(e) => {
            if (!accepts(e.currentTarget, e.clipboardData.getData('text/plain'))) e.preventDefault()
          }}
          onDrop={(e) => e.preventDefault()}
          onInput={(e) => {
            const input = e.currentTarget
            if (!/^[0-9]{0,8}$/.test(input.value)) {
              input.value = ''
              update(input, 'Gunakan tepat 8 angka untuk PIN.')
            } else update(input)
          }}
          onBlur={(e) => {
            const input = e.currentTarget
            if (!error && input.value && input.value.length < 8) update(input, 'Lengkapi PIN hingga 8 angka.')
          }}
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={(show ? 'Sembunyikan ' : 'Tampilkan ') + label}
          aria-controls={props.id}
          aria-pressed={show}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {(error || hint) && (
        <small id={props.id + '-hint'} role={error ? 'alert' : undefined}>
          {error || hint}
        </small>
      )}
    </div>
  )
}

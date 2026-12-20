'use client'
import { useState, type FormEvent } from 'react'
import { Mail, LogIn } from 'lucide-react'
import { Password, Busy, Feedback } from './common'
import { send, type Outcome } from './request'

export function LoginForm() {
  const [result, setResult] = useState<Outcome>()
  const [pending, setPending] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    setPending(true)
    setResult(undefined)
    const outcome = await send('/api/akses', {
      action: 'masuk',
      email: form.get('email'),
      password: form.get('password'),
    })
    if (outcome.ok) {
      window.location.replace(outcome.redirect || '/dashboard')
      return
    }
    setResult(outcome)
    setPending(false)
  }
  return (
    <form className="login-fields" onSubmit={submit}>
      <div className="dash-field">
        <label htmlFor="email">Email</label>
        <div className="dash-mail">
          <Mail size={18} />
          <input
            name="email"
            id="email"
            type="email"
            required
            autoComplete="username"
            placeholder="Email pengelola"
            maxLength={200}
          />
        </div>
      </div>
      <Password
        name="password"
        label="Kata sandi"
        placeholder="Masukkan kata sandi"
        required
        autoComplete="current-password"
        maxLength={200}
      />
      <Feedback outcome={result} />
      <button disabled={pending} className="dash-btn dash-primary" type="submit">
        {pending ? <Busy /> : <LogIn size={18} />} {pending ? 'Memeriksa akun…' : 'Masuk'}
      </button>
    </form>
  )
}

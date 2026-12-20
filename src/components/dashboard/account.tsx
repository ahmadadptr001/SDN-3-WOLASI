'use client'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { KeyRound, Save } from 'lucide-react'
import { type Account } from '@/lib/dashboard/catalog'
import { send, type Outcome } from './request'
import { Feedback, Busy, Password } from './common'
export function MyAccount({ member }: { member: Account }) {
  const [pending, setPending] = useState('')
  const [nameStatus, setName] = useState<Outcome>()
  const [passStatus, setPass] = useState<Outcome>()
  const router = useRouter()
  async function submit(event: FormEvent<HTMLFormElement>, action: 'nama' | 'sandi') {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form))
    const show = action === 'nama' ? setName : setPass
    if (action === 'sandi' && data.next !== data.confirm) {
      show({ ok: false, status: 400, message: 'Kedua kata sandi baru harus sama.' })
      return
    }
    show(undefined)
    setPending(action)
    const reply = await send('/api/akses', { action, ...data })
    setPending('')
    show(reply)
    if (reply.ok) {
      if (action === 'sandi') form.reset()
      if (reply.redirect) window.location.replace(reply.redirect)
      else router.refresh()
    }
  }
  return (
    <>
      <div className="dash-head">
        <div>
          <h1>{member.change_password ? 'Ganti kata sandi sementara' : 'Akun saya'}</h1>
          <p>
            {member.change_password
              ? 'Buat kata sandi pribadi sebelum mengelola situs sekolah.'
              : 'Sesuaikan nama tampilan dan keamanan akun Anda.'}
          </p>
        </div>
      </div>
      <div className="dash-account">
        {!member.change_password && (
          <form onSubmit={(e) => submit(e, 'nama')} className="dash-panel dash-form-panel">
            <h2>Profil pengelola</h2>
            <div className="dash-field">
              <label htmlFor="display_name">Nama tampilan</label>
              <input
                type="text"
                id="display_name"
                name="display_name"
                defaultValue={member.display_name}
                required
                maxLength={90}
              />
            </div>
            <div className="dash-field">
              <label htmlFor="account-email">Email</label>
              <input id="account-email" type="email" value={member.email} readOnly disabled />
            </div>
            <div className="dash-field">
              <label htmlFor="account-role">Peran</label>
              <input
                id="account-role"
                value={member.role === 'admin' ? 'Admin' : 'Operator'}
                readOnly
                disabled
              />
            </div>
            <Feedback outcome={nameStatus} />
            <button type="submit" className="dash-btn" disabled={!!pending}>
              {pending === 'nama' ? <Busy /> : <Save size={17} />}Simpan nama
            </button>
          </form>
        )}
        <form
          id="keamanan"
          tabIndex={-1}
          onSubmit={(e) => submit(e, 'sandi')}
          className="dash-panel dash-form-panel"
        >
          <h2>Keamanan akun</h2>
          <input type="email" readOnly autoComplete="username" value={member.email} hidden />
          <Password
            label={member.change_password ? 'Kata sandi sementara' : 'Kata sandi saat ini'}
            required
            autoComplete="current-password"
            name="password"
          />
          <Password
            label="Kata sandi baru"
            required
            minLength={12}
            maxLength={72}
            autoComplete="new-password"
            name="next"
            hint="Gunakan minimal 12 karakter. Pilih kata sandi yang berbeda dari akun lain."
          />
          <Password
            label="Ulangi kata sandi baru"
            required
            minLength={12}
            maxLength={72}
            autoComplete="new-password"
            name="confirm"
          />
          <Feedback outcome={passStatus} />
          <button className="dash-btn dash-primary" type="submit" disabled={!!pending}>
            {pending === 'sandi' ? <Busy /> : <KeyRound size={17} />}Ganti kata sandi
          </button>
        </form>
      </div>
    </>
  )
}

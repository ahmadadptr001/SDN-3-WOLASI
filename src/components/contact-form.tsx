'use client'

import { useState, type FormEvent } from 'react'
import Link from '@/components/site-link'
import { Check, CheckCircle2, Copy, Mail, Send } from 'lucide-react'
import { topics } from '@/lib/topics'

export function CopyEmail({ email }: { email: string }) {
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready')
  return (
    <button
      type="button"
      className="copy-email"
      aria-label="Salin surel"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(email)
          setState('copied')
        } catch {
          setState('manual')
        }
        setTimeout(() => setState('ready'), 3000)
      }}
    >
      {state === 'copied' ? <Check size={16} /> : <Copy size={16} />}
      <span aria-live="polite">
        {state === 'ready' ? 'Salin' : state === 'copied' ? 'Disalin' : 'Salin manual'}
      </span>
    </button>
  )
}

export function ContactForm({
  online,
  ppdb,
  email,
  schoolName,
}: {
  schoolName: string
  online: boolean
  ppdb: boolean
  email: string
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [mail, setMail] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const fields = Object.fromEntries(data.entries())
    const message = String(fields.message).trim()
    const name = String(fields.name).trim()
    setError('')
    setMail('')
    if (name.length < 2 || message.length < 15) {
      setError('Gunakan minimal 2 karakter untuk nama dan 15 karakter untuk pesan.')
      return
    }
    if (/\d{16,}/.test(message)) {
      setError('Hapus nomor identitas dari pesan Anda.')
      return
    }
    const mailto =
      'mailto:' +
      email +
      '?subject=' +
      encodeURIComponent(String(fields.topic)) +
      '&body=' +
      encodeURIComponent('Yth. ' + schoolName + ',\n\n' + message + '\n\n' + name + '\n' + fields.email)
    if (!online) {
      setMail(mailto)
      window.location.href = mailto
      return
    }
    setPending(true)
    try {
      const res = await fetch('/api/kontak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, consent: data.get('consent') === 'on' }),
        signal: AbortSignal.timeout(12000),
      })
      const result = await res.json()
      if (res.status === 201) {
        form.reset()
        setSaved(true)
      } else {
        setError(result.message)
        if (res.status >= 500) setMail(mailto)
      }
    } catch {
      setError('Kami belum menerima konfirmasi. Periksa koneksi atau lanjutkan lewat surel.')
      setMail(mailto)
    } finally {
      setPending(false)
    }
  }
  return (
    <section id="pesan" className="contact-form">
      <h2>{ppdb ? 'Tanyakan tentang PPDB' : 'Kirim pertanyaan'}</h2>
      {saved ? (
        <div role="status" className="success">
          <CheckCircle2 size={32} />
          <h3>Pesan telah diterima</h3>
          <p>
            Pesan Anda tersimpan di kotak masuk sekolah. Periksa surel yang Anda berikan untuk menunggu
            balasan.
          </p>
          <button type="button" className="btn secondary" onClick={() => setSaved(false)}>
            Kirim pesan lain
          </button>
        </div>
      ) : (
        <>
          <p>
            Gunakan nama dan surel orang tua atau wali. Jangan sertakan NIK, NISN, atau data pribadi anak.
          </p>
          <form action="/api/kontak" method="post" onSubmit={submit} aria-busy={pending}>
            <div className="form-pair">
              <label>
                Nama lengkap
                <input
                  name="name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Nama Anda"
                />
              </label>
              <label>
                Alamat surel
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={200}
                  autoComplete="email"
                  placeholder="nama@contoh.id"
                />
              </label>
            </div>
            <label>
              Topik
              <select name="topic" defaultValue={topics[ppdb ? 1 : 0]}>
                {topics.map((topic) => (
                  <option key={topic}>{topic}</option>
                ))}
              </select>
            </label>
            <label>
              Pesan
              <textarea
                name="message"
                required
                minLength={15}
                maxLength={1500}
                rows={5}
                placeholder="Tulis pertanyaan Anda di sini (minimal 15 karakter)."
              />
            </label>
            <input
              name="website"
              className="trap"
              autoComplete="off"
              type="text"
              tabIndex={-1}
              aria-hidden="true"
            />
            <label className="consent">
              <input type="checkbox" name="consent" required />
              <span>
                Saya setuju informasi ini digunakan untuk menanggapi pertanyaan saya sesuai{' '}
                <Link href="/kebijakan-privasi" target="_blank">
                  kebijakan privasi
                </Link>
                .
              </span>
            </label>
            {!online && <p>Anda akan diarahkan ke aplikasi surel. Tinjau draf dan kirim dari sana.</p>}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {mail && (
              <a className="more" href={mail}>
                <Mail size={17} /> Lanjutkan lewat aplikasi surel
              </a>
            )}
            <button className="btn primary" type="submit" disabled={pending}>
              {pending ? 'Mengirim…' : online ? 'Kirim Pesan' : 'Buat Draf Surel'}
              <Send size={16} />
            </button>
          </form>
        </>
      )}
    </section>
  )
}

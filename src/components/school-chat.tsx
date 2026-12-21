'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowUp,
  CalendarDays,
  ChevronRight,
  Files,
  FileSearch,
  MapPin,
  Phone,
  RotateCcw,
  School,
} from 'lucide-react'
import Link from '@/components/site-link'
import { answerQuestion, type SchoolHelp, type Reply } from '@/lib/school-help'

const prompts = [
  ['Jadwal PPDB', CalendarDays],
  ['Syarat berkas', Files],
  ['Cek status', FileSearch],
  ['Fasilitas', School],
  ['Lokasi sekolah', MapPin],
  ['Kontak sekolah', Phone],
] as const
type Exchange = Reply & { question: string; id: number }

export default function SchoolChat({ close }: { close: () => void }) {
  const [help, setHelp] = useState<SchoolHelp>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<Exchange[]>([])
  const [pending, setPending] = useState<Exchange>()
  const history = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const latest = messages.at(-1)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        // Hanya mengambil daftar jawaban. Isi chat tidak menjadi bagian permintaan.
        const response = await fetch('/api/bantuan', {
          cache: 'no-store',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18000)]),
        })
        if (!response.ok) throw Error()
        const data: SchoolHelp = await response.json()
        if (!data?.topics?.period || !Array.isArray(data.facilities)) throw Error()
        if (!controller.signal.aborted) setHelp(data)
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    }
    void load()
    return () => controller.abort()
  }, [attempt])

  useEffect(() => {
    if (!pending) return
    // Satu jeda singkat per jawaban. Tutup atau hapus percakapan membatalkan balasan.
    const delay = Math.min(1950, 810 + pending.answer.text.length * 4)
    const timer = window.setTimeout(() => {
      setMessages((previous) => [...previous.slice(-29), pending])
      setPending(undefined)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [pending])

  useEffect(() => {
    const box = history.current
    if (!box) return
    // Tampilkan awal jawaban panjang meski papan ketik mengurangi tinggi layar.
    const answer = box.querySelector('.chat-exchange:last-child .chat-reply')
    if (!answer) {
      box.scrollTop = 0
      return
    }
    const top = answer.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    box.scrollTo({
      top: Math.min(box.scrollHeight - box.clientHeight, top - 10),
      behavior: reduce ? 'instant' : 'smooth',
    })
  }, [latest, pending])

  function ask(input: string) {
    const question = input.trim()
    if (!question || !help || pending) return
    const reply = answerQuestion(question, help, latest?.topic)
    const item = {
      ...reply,
      question: reply.hidden ? 'Pesan pribadi disembunyikan' : question,
      id: nextId.current++,
    }
    setPending(item)
    setDraft('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    ask(draft)
  }

  if (error)
    return (
      <div className="chat-loading" role="status">
        <p>Informasi sekolah belum bisa dimuat. Silakan coba lagi atau hubungi sekolah.</p>
        <button
          type="button"
          onClick={() => {
            setError(false)
            setAttempt((i) => i + 1)
          }}
        >
          <RotateCcw size={15} aria-hidden />
          Coba lagi
        </button>
        <Link href="/kontak#pesan" onNavigate={close} prefetch={false}>
          Hubungi sekolah
        </Link>
      </div>
    )

  if (!help)
    return (
      <p className="chat-loading" role="status">
        Memuat informasi sekolah…
      </p>
    )
  const suggestions = latest?.answer.suggestions
  const exchanges = pending ? [...messages, pending] : messages

  return (
    <>
      <div className="chat-history" ref={history} tabIndex={0} aria-label="Percakapan" role="region">
        <div className="chat-answer chat-hello">
          <p>
            <strong>
              Halo, saya Wola! <span aria-hidden>👋</span>
            </strong>
          </p>
          <p>Ada yang ingin Anda tanyakan tentang sekolah atau pendaftaran murid baru?</p>
        </div>
        <div role="log" aria-label="Pesan Wola" aria-live="polite" aria-relevant="additions">
          {exchanges.map(({ id, question, answer }) => (
            <div key={id} className="chat-exchange">
              <p className="chat-question">
                <span className="sr-only">Anda bertanya. </span>
                {question}
              </p>
              {pending?.id === id ? (
                <div key="typing" className="chat-reply chat-typing" role="status">
                  <span className="sr-only">Wola sedang mengetik…</span>
                  <i />
                  <i />
                  <i />
                </div>
              ) : (
                <div key="answer" className="chat-reply chat-answer">
                  <p>
                    <span className="sr-only">Wola menjawab. </span>
                    {answer.text}
                  </p>
                  {answer.href && (
                    <Link href={answer.href} prefetch={false} onNavigate={close}>
                      {answer.label}
                      <ChevronRight size={16} aria-hidden />
                    </Link>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
        {!pending && (
          <div
            className={latest ? 'chat-ideas' : 'chat-ideas chat-start'}
            role="group"
            aria-label="Pertanyaan cepat"
          >
            {suggestions?.length
              ? suggestions.map((topic) => (
                  <button key={topic} type="button" onClick={() => ask(topic)}>
                    {topic}
                  </button>
                ))
              : prompts.map(([topic, Icon]) => (
                  <button key={topic} type="button" onClick={() => ask(topic)}>
                    {!latest && <Icon size={17} strokeWidth={1.85} aria-hidden />}
                    {topic}
                  </button>
                ))}
          </div>
        )}
      </div>
      <div className="chat-write">
        <div className="chat-privacy">
          <span id="chat-hint">Jangan tulis PIN atau data pribadi.</span>
          {(pending || latest) && (
            <button
              type="button"
              onClick={() => {
                setPending(undefined)
                setMessages([])
                setDraft('')
              }}
              aria-label="Hapus percakapan"
            >
              <RotateCcw size={14} aria-hidden />
              Hapus
            </button>
          )}
        </div>
        <form onSubmit={submit} autoComplete="off">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={240}
            placeholder="Tanya Wola…"
            aria-label="Pertanyaan untuk Wola"
            aria-describedby="chat-hint"
            spellCheck={false}
            autoComplete="off"
          />
          <button type="submit" disabled={!draft.trim() || !!pending} aria-label="Kirim pertanyaan">
            <ArrowUp size={21} strokeWidth={2.35} aria-hidden />
          </button>
        </form>
      </div>
    </>
  )
}

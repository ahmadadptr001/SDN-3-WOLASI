'use client'

import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Cookie, MessageCircleMore, X } from 'lucide-react'
import { Wola } from './wola'
import Link from '@/components/site-link'
import { chooseCookies, useCookieChoice, type CookieChoice } from '@/lib/visitor-preferences'

const SchoolChat = dynamic(() => import('./school-chat'), {
  loading: () => (
    <p className="chat-loading" role="status">
      Menyiapkan percakapan…
    </p>
  ),
})

const choiceLabels = {
  accept: 'Cookie opsional diizinkan.',
  reject: 'Cookie opsional ditolak.',
  skip: 'Pilihan dilewati untuk tab ini.',
}

function dismissPanel(node: HTMLElement | null, transform: string, done: () => void) {
  if (!node || !node.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    done()
    return
  }
  if (node.dataset.closing) return
  node.dataset.closing = 'true'
  const end = node.animate([{ transform, opacity: 0 }], {
    duration: 215,
    easing: 'cubic-bezier(.45,0,.3,1)',
    fill: 'forwards',
  })
  end.finished.then(done, done)
}

function ChatPanel({ school, close }: { school: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    // Pada ponsel, papan ketik dapat mengecilkan area tampilan tanpa mengubah tinggi halaman.
    const viewport = window.visualViewport
    function fitKeyboard() {
      if (!viewport || viewport.scale !== 1) return
      panel.style.setProperty('--chat-height', viewport.height + 'px')
      panel.style.setProperty(
        '--chat-offset',
        Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + 'px',
      )
    }
    fitKeyboard()
    viewport?.addEventListener('resize', fitKeyboard)
    viewport?.addEventListener('scroll', fitKeyboard)
    return () => {
      viewport?.removeEventListener('resize', fitKeyboard)
      viewport?.removeEventListener('scroll', fitKeyboard)
      panel.close()
    }
  }, [])

  function dismiss() {
    dismissPanel(dialog.current, 'translateY(18px) scale(.8)', () => {
      // Lepaskan fokus modal sebelum mengembalikannya ke tombol Wola.
      dialog.current?.close()
      close()
    })
  }

  return (
    <dialog
      className="school-chat"
      ref={dialog}
      aria-labelledby="chat-title"
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) dismiss()
      }}
    >
      <div className="chat-inner">
        <div className="chat-head">
          <span className="chat-avatar">
            <Wola />
          </span>
          <div>
            <h2 id="chat-title">Wola</h2>
            <p>Asisten virtual · {school}</p>
          </div>
          <button type="button" className="visitor-close" aria-label="Tutup percakapan" onClick={dismiss}>
            <X aria-hidden size={20} />
          </button>
        </div>
        <SchoolChat close={close} />
      </div>
    </dialog>
  )
}

function Controls({ school, standalone }: { school: string; standalone: boolean }) {
  const choice = useCookieChoice()
  const [settings, setSettings] = useState(false)
  const [chat, setChat] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const notice = useRef<HTMLElement>(null)
  const visible = settings || (choice === 'ask' && !standalone)

  useEffect(() => {
    if (settings) notice.current?.focus()
  }, [settings])

  useEffect(() => {
    const bar = notice.current
    if (!visible || !bar) return
    const root = document.documentElement
    const observer = new ResizeObserver(() =>
      root.style.setProperty('--cookie-space', bar.offsetHeight + 'px'),
    )
    observer.observe(bar)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--cookie-space')
    }
  }, [visible])

  function dismiss(next?: CookieChoice) {
    dismissPanel(notice.current, 'translateY(100%)', () => {
      if (next) chooseCookies(next)
      setSettings(false)
      if (settings) trigger.current?.focus({ preventScroll: true })
    })
  }

  function closeChat() {
    setChat(false)
    requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }))
  }

  const chatButton = (
    <button
      type="button"
      className={standalone ? 'footer-chat' : 'chat-launcher'}
      aria-label="Buka chat dengan Wola"
      aria-haspopup="dialog"
      disabled={!choice || visible}
      ref={launcher}
      onClick={() => setChat(true)}
    >
      {standalone ? (
        <>
          <MessageCircleMore size={18} aria-hidden />
          Chat dengan Wola
        </>
      ) : (
        <span className="launcher-face">
          <Wola />
          <svg className="launcher-dots" viewBox="0 0 34 30" fill="currentColor" aria-hidden>
            <path
              d="M2 13C2 6 8 2 17 2s15 4 15 11-6 11-15 11h-3l-7 4 1-6c-4-2-6-5-6-9Z"
              stroke="white"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {[10, 17, 24].map((x) => (
              <circle key={x} cx={x} cy="13" r="1.8" fill="white" />
            ))}
          </svg>
        </span>
      )}
    </button>
  )

  return (
    <>
      <div className="footer-actions">
        <button
          ref={trigger}
          className="cookie-settings"
          type="button"
          disabled={!choice}
          aria-expanded={visible}
          aria-controls={visible ? 'cookie-notice' : undefined}
          onClick={() => {
            if (visible) notice.current?.focus()
            else setSettings(true)
          }}
        >
          <Cookie size={18} aria-hidden />
          Pengaturan cookie
        </button>
        {standalone && chatButton}
      </div>
      {choice &&
        createPortal(
          <>
            <div className="visitor-dock">
              {visible && (
                <section
                  id="cookie-notice"
                  tabIndex={-1}
                  ref={notice}
                  aria-labelledby="cookie-title"
                  className="cookie-notice"
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') dismiss(choice === 'ask' ? 'skip' : undefined)
                  }}
                >
                  <div className="cookie-inner wrap">
                    <div className="cookie-intro">
                      <span className="cookie-icon">
                        <Cookie size={27} strokeWidth={1.8} aria-hidden />
                      </span>
                      <div>
                        <h2 id="cookie-title">Pilihan cookie</h2>
                        <p>
                          Cookie opsional mengingat filter Galeri. Cookie untuk login dan PPDB tetap aktif apa
                          pun pilihan Anda.{' '}
                          <Link
                            href="/kebijakan-privasi#cookie"
                            prefetch={false}
                            onClick={() => setSettings(false)}
                          >
                            Pelajari lebih lanjut
                          </Link>
                        </p>
                        {choice !== 'ask' && <p className="cookie-status">{choiceLabels[choice]}</p>}
                      </div>
                      {choice !== 'ask' && (
                        <button
                          type="button"
                          className="visitor-close"
                          aria-label="Tutup pengaturan cookie"
                          onClick={() => dismiss()}
                        >
                          <X aria-hidden size={18} />
                        </button>
                      )}
                    </div>
                    <div className="cookie-actions">
                      <button type="button" onClick={() => dismiss('accept')}>
                        Terima semua
                      </button>
                      <button type="button" onClick={() => dismiss('reject')}>
                        Tolak semua
                      </button>
                      <button type="button" title="Lewati untuk tab ini" onClick={() => dismiss('skip')}>
                        Lewati
                      </button>
                    </div>
                  </div>
                </section>
              )}
              {!visible && !standalone && chatButton}
            </div>
            {chat && <ChatPanel school={school} close={closeChat} />}
          </>,
          document.body,
        )}
    </>
  )
}

export function VisitorTools({ school }: { school: string }) {
  const path = usePathname()
  // Sisakan layar untuk peta dan formulir yang memuat data keluarga.
  const standalone = path === '/petunjuk-arah' || path.startsWith('/ppdb/')
  return <Controls key={path} school={school} standalone={standalone} />
}

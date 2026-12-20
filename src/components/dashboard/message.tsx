'use client'
import { useState } from 'react'
import Link from '@/components/site-link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, MailCheck, MailOpen, Reply } from 'lucide-react'
import { type Row, readable } from '@/lib/dashboard/catalog'
import { dateText } from '@/lib/format'
import { Feedback, Busy } from './common'
import { send, type Outcome } from './request'
export function Message({ item }: { item: Row }) {
  const router = useRouter()
  const [result, setResult] = useState<Outcome>()
  const [pending, setPending] = useState(false)
  async function mark() {
    setPending(true)
    const reply = await send('/api/dashboard/pesan', {
      action: 'toggle',
      id: readable(item.id),
      revision: item.revision,
    })
    setPending(false)
    setResult(reply)
    if (reply.ok) router.refresh()
  }
  return (
    <div className="dash-document">
      <Link href="/dashboard/pesan" prefetch={false} className="dash-return">
        <ChevronLeft size={16} />
        Kotak pesan
      </Link>
      <div className="dash-head">
        <div>
          <h1>{item.topic}</h1>
          <p>{dateText(readable(item.created_at), { dateStyle: 'full', timeStyle: 'short' })} WITA</p>
        </div>
        <span className="dash-status" data-state={item.handled ? 'Selesai' : 'Baru'}>
          {item.handled ? 'Selesai' : 'Baru'}
        </span>
      </div>
      <article className="dash-panel dash-form-panel">
        <div>
          <h2>{item.name}</h2>
          <p>{item.email}</p>
        </div>
        <p className="dash-message">{item.message}</p>
        <Feedback outcome={result} />
        <div className="dash-actions">
          <a
            className="dash-btn dash-primary"
            href={'mailto:' + item.email + '?subject=' + encodeURIComponent('Menanggapi ' + item.topic)}
          >
            <Reply size={16} />
            Balas via email
          </a>
          <button className="dash-btn" disabled={pending} type="button" onClick={mark}>
            {pending ? <Busy /> : item.handled ? <MailOpen size={16} /> : <MailCheck size={16} />}
            {item.handled ? 'Tandai belum selesai' : 'Tandai selesai'}
          </button>
        </div>
      </article>
    </div>
  )
}

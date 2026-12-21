import { publicMetadata } from '@/lib/metadata'
import { pageContent } from '@/lib/pages'
import Link from '@/components/site-link'
import { Requirements } from '@/components/ppdb/requirements'
import { activePeriod } from '@/lib/ppdb/database'
import { availability, availabilityLabels, periodTitle } from '@/lib/ppdb/model'
import { dateText } from '@/lib/format'
import { ExternalLink, ChevronDown, CalendarDays, FilePenLine, FileSearch } from 'lucide-react'
import { getSite } from '@/lib/supabase'

import { Checklist } from '@/components/checklist'
import { ContactCallout, PageBody, Reference } from '@/components/shared'
import { PageHead } from '@/components/page-head'

export function generateMetadata() {
  return publicMetadata('ppdb', 'PPDB dan SPMB Kelas I')
}

export const dynamic = 'force-dynamic'
const stages = [
  ['Isi formulir', 'Pilih jalur, lengkapi data murid dan email wali, lalu buat PIN 8 angka.'],
  ['Kirim berkas', 'Simpan nomor pendaftaran, unggah dokumen, lalu kirim pengajuan.'],
  ['Cek verifikasi', 'Gunakan nomor dan PIN untuk melihat catatan dan memperbaiki berkas.'],
  ['Lihat hasil', 'Jika diterima, bawa dokumen asli untuk daftar ulang sesuai jadwal.'],
]

export default async function Admissions() {
  const [{ school, pages }, { period, online }] = await Promise.all([getSite(), activePeriod()])
  const state = availability(period)
  const dates = period
    ? [
        ['Pendaftaran', dateText(period.opens_on) + ' – ' + dateText(period.closes_on)],
        ['Batas perbaikan', dateText(period.correct_until)],
        ['Pengumuman', period.announce_on ? dateText(period.announce_on) : 'Menunggu informasi sekolah'],
        [
          'Batas daftar ulang',
          period.enroll_until ? dateText(period.enroll_until) : 'Menunggu informasi sekolah',
        ],
      ]
    : []
  const content = pageContent(pages, 'ppdb')
  const sources = pageContent(pages, 'sumber')
  return (
    <>
      <PageHead
        variant="ppdb"
        title="Penerimaan"
        accent="Murid Baru"
        image={content.image}
        lead={content.lead}
      >
        <div className="spmb-actions">
          <Link href="/ppdb/daftar" prefetch={false} className="btn primary">
            <FilePenLine size={18} />
            Daftar online
          </Link>
          <Link className="btn secondary" href="/ppdb/status">
            <FileSearch size={18} />
            Cek status
          </Link>
        </div>
      </PageHead>
      <PageBody className="spmb-index">
        <section className="spmb-schedule" data-state={state} aria-label="Jadwal dan pendaftaran">
          <div className="spmb-schedule-intro">
            <span className="spmb-mark">
              <CalendarDays size={23} />
            </span>
            <div>
              <h2>
                {online
                  ? state === 'inactive'
                    ? 'Pendaftaran belum dibuka'
                    : availabilityLabels[state]
                  : 'Jadwal belum bisa dimuat'}
              </h2>
              {period ? (
                <p>
                  {periodTitle(period)} · {period.capacity} kursi · WITA
                </p>
              ) : (
                !school.admission_note && (
                  <p>
                    {online
                      ? 'Jadwal dan kuota akan diumumkan oleh sekolah.'
                      : 'Coba muat ulang atau hubungi panitia sekolah.'}
                  </p>
                )
              )}
            </div>
          </div>
          <Link className="more" href="/kontak?topik=ppdb#pesan">
            Tanya Sekolah
          </Link>
          {period && (
            <dl>
              {dates.map(([label, text]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          )}
          {school.admission_note && <p className="spmb-notice">{school.admission_note}</p>}
          {school.admission_url && (
            <a className="more" href={school.admission_url} target="_blank" rel="noreferrer">
              Kanal resmi penerimaan
              <ExternalLink size={15} />
            </a>
          )}
        </section>
        <section className="spmb-mechanism">
          <h2>Alur pendaftaran</h2>
          <ol>
            {stages.map(([name, description], i) => (
              <li key={name}>
                <span aria-hidden>{i + 1}</span>
                <h3>{name}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </section>
        <div className="two-col admission-info section-rule">
          <section>
            <h2>Persyaratan kelas I</h2>
            <h3>Usia masuk kelas I</h3>
            <p>{content.age}</p>
            <Requirements period={period} />
            <p>{content.documents}</p>
            <div className="references">
              <Reference href={sources.admission}>Permendikdasmen No. 3 Tahun 2025</Reference>
              <Reference href={sources.faq}>Panduan nasional SPMB</Reference>
            </div>
          </section>
          <Checklist steps={content.steps} />
        </div>
        <section className="two-col faq section-rule">
          <h2>Pertanyaan yang sering diajukan</h2>
          <div>
            {content.questions.map(([q, a], i) => (
              <details key={i}>
                <summary>
                  {q}
                  <ChevronDown />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <ContactCallout
          topic
          title="Masih ada pertanyaan tentang pendaftaran?"
          body="Sampaikan pertanyaan tentang penerimaan kelas I langsung kepada sekolah."
        />
      </PageBody>
    </>
  )
}

import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import { identify, type Identity } from '@/lib/dashboard/auth'
import { type Section, type Row, type Editor, readable } from '@/lib/dashboard/catalog'
import {
  isSection,
  isCollection,
  isDirect,
  isPage,
  initialRow,
  singleEditor,
  pageEditor,
  collectionEditor,
} from '@/lib/dashboard/definitions'
import {
  allImages,
  editablePage,
  listEntries,
  oneRow,
  openMessages,
  overview,
  schoolData,
  schoolStatistics,
} from '@/lib/dashboard/data'
import { DashboardShell } from '@/components/dashboard/shell'
import { ContentList } from '@/components/dashboard/list'
import { ContentEditor } from '@/components/dashboard/editor'
import { MediaProvider } from '@/components/dashboard/media-sources'
import { PageIndex } from '@/components/dashboard/page-index'
import { Message } from '@/components/dashboard/message'
import { MyAccount } from '@/components/dashboard/account'
import { Overview } from '@/components/dashboard/overview'
import { LoadingSignal } from '@/components/loading-signal'
import { z } from 'zod'
import { ApplicationReview } from '@/components/dashboard/ppdb-review'
import { AdmissionList } from '@/components/dashboard/ppdb-list'
import { PeriodForm } from '@/components/dashboard/ppdb-period'
import { admissionDetails, adminAdmissions, admissionSummary, periodById, dbIssue } from '@/lib/ppdb/database'
import { InputError } from '@/lib/dashboard/validation'
import { editedFiles, getSite } from '@/lib/supabase'
import { photo } from '@/lib/format'
import { pageContent } from '@/lib/pages'
import { welcomeContent } from '@/lib/welcome'
import '../dashboard.css'
import '../ppdb.css'

export const metadata = { title: 'Dashboard pengelola', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ bagian?: string[] }>; searchParams: Promise<{ periode?: string }> }

export default async function Dashboard({ params, searchParams }: Props) {
  const [viewer, { bagian = [] }] = await Promise.all([identify(), params])
  if (!viewer) redirect('/login')
  const [section = 'ringkasan'] = bagian
  if (viewer.member.change_password && section !== 'akun') redirect('/dashboard/akun')
  if (section === 'pengguna' && viewer.member.role !== 'admin') redirect('/dashboard')
  if (!isSection(section) || bagian.length > 3) notFound()
  // Kirim pengalihan akses sebelum mulai menampilkan konten secara bertahap.
  return (
    <Suspense fallback={<LoadingSignal />}>
      <DashboardContent viewer={viewer} bagian={bagian} section={section} searchParams={searchParams} />
    </Suspense>
  )
}

async function DashboardContent({
  viewer,
  bagian,
  section,
  searchParams,
}: {
  viewer: Identity
  bagian: string[]
  section: Section
  searchParams: Props['searchParams']
}) {
  const [, mode, id] = bagian
  const [school, unread, admissions, query, edits] = await Promise.all([
    schoolData(viewer.db),
    viewer.member.change_password ? 0 : openMessages(viewer.db),
    viewer.member.change_password
      ? { pending: 0, recoveries: 0, active: false }
      : admissionSummary(viewer.db),
    searchParams,
    viewer.member.change_password ? new Map<string, string>() : editedFiles(viewer.db),
  ])
  const name = readable(school.name)
  return (
    <MediaProvider files={Object.fromEntries(Array.from(edits, ([id, file]) => [photo(id), photo(file)]))}>
      <DashboardShell
        pendingAdmissions={admissions.pending}
        pendingRecoveries={admissions.recoveries}
        section={section}
        detail={!!mode}
        member={viewer.member}
        unread={unread}
        logo={readable(school.logo) || null}
        name={name}
        key={bagian.join('/')}
      >
        <Suspense fallback={<LoadingSignal />}>
          <SectionBody
            selected={query.periode}
            admissions={admissions}
            section={section}
            mode={mode}
            id={id}
            school={school}
            unread={unread}
            viewer={viewer}
          />
        </Suspense>
      </DashboardShell>
    </MediaProvider>
  )
}
type SectionProps = {
  selected?: string
  admissions: { pending: number; recoveries: number; active: boolean }
  section: Section
  mode?: string
  id?: string
  school: Row
  unread: number
  viewer: Identity
}
function checkMissing(error: unknown): never {
  if (error instanceof InputError && error.status === 404) notFound()
  throw error
}
async function SectionBody({
  section,
  mode,
  id,
  school,
  unread,
  viewer,
  selected,
  admissions,
}: SectionProps) {
  const { member, db } = viewer
  if (section === 'ppdb') {
    if (!mode) {
      const summary = await adminAdmissions(db)
      return <AdmissionList {...summary} selected={selected} />
    }
    if (mode === 'pendaftar' && id && z.uuid().safeParse(id).success) {
      const details = await admissionDetails(db, id, true).catch(checkMissing)
      return <ApplicationReview initial={details} admin={member.role === 'admin'} />
    }
    if (mode === 'periode' && id === 'baru') return <PeriodForm locked={false} />
    if (mode === 'periode' && id && z.uuid().safeParse(id).success) {
      const [period, count] = await Promise.all([
        periodById(db, id).catch(checkMissing),
        db.from('wolasi_applications').select('id', { count: 'exact', head: true }).eq('period_id', id),
      ])
      dbIssue(count.error)
      return <PeriodForm initial={period} locked={Boolean(count.count)} />
    }
    if (mode !== 'informasi' || id) notFound()
  }
  if (mode && section !== 'halaman' && section !== 'ppdb' && !isCollection(section)) notFound()
  if (section === 'ringkasan') {
    const [data, { pages, team }] = await Promise.all([overview(db), getSite()])
    const principalName = welcomeContent(
      {
        principal_name: readable(school.principal_name) || null,
        principal_image: readable(school.principal_image) || null,
        welcome_message: readable(school.welcome_message) || null,
      },
      team,
    ).name
    return (
      <Overview
        principalName={principalName}
        pendingAdmissions={admissions.pending}
        banner={pageContent(pages, 'beranda').image}
        data={data}
        member={member}
        unread={unread}
        admission={admissions.active || Boolean(school.admission_note)}
      />
    )
  }
  if (section === 'akun') return <MyAccount member={member} />
  let definition: Editor
  let entry: Row
  let key = id
  if (isDirect(section)) {
    definition = singleEditor(section)
    entry = section === 'statistik' ? await schoolStatistics(db, school) : school
  } else if (section === 'beranda' || section === 'halaman') {
    if (section === 'halaman' && !mode) return <PageIndex />
    const page = section === 'beranda' ? 'beranda' : mode
    if (!page || !isPage(page) || id) notFound()
    definition = pageEditor(page)
    key = page
    entry = await editablePage(db, page)
  } else if (isCollection(section)) {
    if (!mode)
      return <ContentList section={section} items={await listEntries(viewer, section)} account={member} />
    const adding = mode === 'baru' && !id
    if (!adding && (mode !== 'edit' || !id || !/^[a-z0-9-]{1,120}$/.test(id))) notFound()
    if (adding && section === 'pesan') notFound()
    if (section === 'pengguna' && id === member.id) redirect('/dashboard/akun')
    const item = adding ? initialRow(section) : await oneRow(db, section, id!)
    if (!item) notFound()
    if (section === 'pesan') return <Message item={item} />
    definition = collectionEditor(section, adding)
    entry = item
    if (
      id &&
      ['fasilitas', 'berita', 'karya'].includes(section) &&
      item.published &&
      (!item.date ||
        readable(item.date) <=
          new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Makassar' }).format(new Date()))
    )
      definition.preview = '/' + section + '/' + id
  } else notFound()
  const pictures = definition.fields.some((f) => f.kind === 'image' || f.kind === 'slides')
    ? await allImages(db)
    : []
  const fields = definition.fields.map((f) => f.name).concat('revision')
  if (section === 'galeri') fields.push('image')
  if (section === 'statistik') fields.push('students', 'groups')
  const data = Object.fromEntries(fields.map((name) => [name, entry[name] ?? null]))
  return <ContentEditor section={section} definition={definition} data={data} id={key} images={pictures} />
}

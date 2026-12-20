import 'server-only'
import { type Database, type Identity } from './auth'
import { type Collection, collections } from './definitions'
import { type Row, type Picture, type Section, readable, paths, dateToday, sections } from './catalog'
import { pageTitles, pageContent, type PageKey } from '@/lib/pages'
import { dateText } from '@/lib/format'

const fail = () => {
  throw Error('Data pengelola belum tersedia.')
}
export async function schoolData(db: Database) {
  const { data, error } = await db.from('wolasi_school').select('*').eq('npsn', '40402013').single()
  if (error || !data) return fail()
  return data as Row
}
export async function schoolStatistics(db: Database, school: Row) {
  const { data, error } = await db
    .from('wolasi_grades')
    .select('student_count,group_count')
    .eq('semester', String(school.semester))
    .order('grade')
  if (error || data.length !== 6) return fail()
  return {
    ...school,
    students: data.map((row) => row.student_count),
    groups: data.map((row) => row.group_count),
  } as Row
}
export async function allImages(db: Database) {
  const items: Picture[] = []
  const size = 500
  for (let start = 0; ; start += size) {
    const { data, error } = await db
      .from('wolasi_gallery')
      .select('image,title,category,alt,published,is_illustration')
      .order('position')
      .order('image')
      .range(start, start + size - 1)
    if (error) return fail()
    items.push(...data)
    if (data.length < size) break
  }
  return items
}
export async function editablePage(db: Database, key: PageKey) {
  const { data, error } = await db
    .from('wolasi_pages')
    .select('revision,content')
    .eq('slug', key)
    .maybeSingle()
  if (error) return fail()
  return { ...pageContent(data ? { [key]: data.content } : {}, key), revision: data?.revision ?? null } as Row
}
export async function oneRow(db: Database, section: Collection, id: string) {
  const { table, key } = collections[section]
  const { data, error } = await db.from(table).select('*').eq(key, id).maybeSingle()
  if (error?.code === '22P02' || error?.code === '22003') return null
  if (error) return fail()
  return data as Row | null
}
export type Entry = {
  id: string
  title: string
  info: string
  note: string
  image?: string
  value?: boolean
  preview?: string
  revision: number
  state?: string
  own?: boolean
  example?: boolean
}
const colNames: Record<Collection, string> = {
  akreditasi: 'year,rating,decree,score,revision',
  guru: 'id,name,role,position,image,published,revision',
  fasilitas: 'slug,title,metric,position,image,published,revision',
  galeri: 'image,title,category,position,is_illustration,published,revision',
  berita: 'slug,title,category,image,date,published,revision',
  karya: 'slug,title,creator,category,image,date,is_example,published,revision',
  pengguna: 'id,display_name,email,role,active,revision,change_password',
  pesan: 'id,name,topic,created_at,handled,revision',
}
function toEntry(section: Collection, row: Row, viewer: string): Entry {
  const id = readable(row[collections[section].key])
  const revision = Number(row.revision)
  const image = readable(row.image)
  if (section === 'pesan')
    return {
      id,
      revision,
      title: readable(row.name),
      info: readable(row.topic),
      note: dateText(readable(row.created_at), { dateStyle: 'medium', timeStyle: 'short' }),
      state: row.handled ? 'Selesai' : 'Baru',
      value: Boolean(row.handled),
    }
  if (section === 'pengguna')
    return {
      id,
      revision,
      title: readable(row.display_name),
      info: readable(row.email),
      note: row.role === 'admin' ? 'Admin' : 'Operator',
      state: !row.active ? 'Nonaktif' : row.change_password ? 'Sandi sementara' : 'Aktif',
      own: id === viewer,
    }
  if (section === 'akreditasi')
    return {
      id,
      revision,
      title: 'Akreditasi ' + row.rating,
      info: readable(row.decree),
      note: readable(row.year),
      preview: paths.akreditasi,
    }
  const value = Boolean(row.published)
  const scheduled = value && Boolean(row.date) && readable(row.date) > dateToday()
  const state =
    section === 'galeri'
      ? value
        ? 'Galeri'
        : 'Pustaka'
      : scheduled
        ? 'Terjadwal'
        : value
          ? 'Terbit'
          : 'Draf'
  const preview =
    value && !scheduled && ['berita', 'karya', 'fasilitas'].includes(section)
      ? paths[section] + '/' + id
      : undefined
  const info =
    section === 'guru'
      ? readable(row.role)
      : section === 'fasilitas'
        ? readable(row.metric)
        : section === 'karya'
          ? row.category + ' · ' + row.creator
          : readable(row.category)
  const note = row.date
    ? dateText(readable(row.date), { dateStyle: 'medium' })
    : row.position
      ? 'Urutan ' + row.position
      : ''
  return {
    id,
    revision,
    title: readable(row.title || row.name),
    info,
    note,
    image,
    preview,
    state,
    value,
    example: Boolean(row.is_example),
  }
}
export async function listEntries({ db, member }: Identity, section: Collection) {
  const spec = collections[section]
  const entries: Entry[] = []
  const size = 500
  for (let start = 0; ; start += size) {
    let query = db
      .from(spec.table)
      .select(colNames[section])
      .order(spec.order, { ascending: spec.ascending, nullsFirst: false })
    if (spec.key !== spec.order) query = query.order(spec.key)
    const { data, error } = await query.range(start, start + size - 1)
    if (error) return fail()
    entries.push(...(data as unknown as Row[]).map((row) => toEntry(section, row, member.id)))
    if (data.length < size) break
  }
  return entries
}
export async function openMessages(db: Database) {
  const { count, error } = await db
    .from('wolasi_inbox')
    .select('*', { count: 'exact', head: true })
    .eq('handled', false)
  if (error) return fail()
  return count ?? 0
}
const tracked = ['berita', 'karya', 'galeri', 'fasilitas', 'guru'] as const
export type Metric = (typeof tracked)[number]

async function recentChanges(db: Database) {
  const start = new Date(dateToday() + 'T00:00:00+08:00')
  start.setUTCDate(start.getUTCDate() - 6)
  const totals = { berita: 0, karya: 0, galeri: 0, fasilitas: 0, guru: 0 }
  const size = 500
  for (let offset = 0; ; offset += size) {
    const { data, error } = await db
      .from('wolasi_activity')
      .select('section,action')
      .in('section', tracked)
      .in('action', ['Menambahkan', 'Mengunggah', 'Menghapus'])
      .gte('created_at', start.toISOString())
      .order('id')
      .range(offset, offset + size - 1)
    if (error) return null
    for (const item of data) totals[item.section as Metric] += item.action === 'Menghapus' ? -1 : 1
    if (data.length < size) return totals
  }
}
export async function overview(db: Database) {
  const [news, works, photos, facilities, people, activity, deltas] = await Promise.all([
    db
      .from('wolasi_posts')
      .select('slug,title,image,date,category,published', { count: 'exact' })
      .order('date', { ascending: false })
      .limit(4),
    db
      .from('wolasi_works')
      .select('slug,title,image,date,category,published', { count: 'exact' })
      .order('date', { ascending: false, nullsFirst: false })
      .limit(4),
    db.from('wolasi_gallery').select('image', { count: 'exact', head: true }),
    db.from('wolasi_facilities').select('slug', { count: 'exact', head: true }),
    db.from('wolasi_team').select('id', { count: 'exact', head: true }),
    db
      .from('wolasi_activity')
      .select('id,action,label,created_at,section,wolasi_members(display_name)')
      .order('created_at', { ascending: false })
      .limit(5),
    recentChanges(db),
  ])
  if ([news, works, photos, facilities, people, activity].some((q) => q.error)) return fail()
  const publications = [
    ...(news.data || []).map((p) => ({ ...p, type: 'berita' as const })),
    ...(works.data || []).map((p) => ({ ...p, type: 'karya' as const })),
  ]
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
    .slice(0, 4)
  const changes = (activity.data ?? []).map((act) => {
    const author = Array.isArray(act.wolasi_members) ? act.wolasi_members[0] : act.wolasi_members
    return {
      id: act.id,
      description: act.action + ' ' + act.label,
      by: author?.display_name || 'Pengelola',
      section: sections[act.section as Section] || pageTitles[act.section as PageKey],
      created: act.created_at,
    }
  })
  return {
    counts: {
      berita: news.count || 0,
      karya: works.count || 0,
      galeri: photos.count || 0,
      fasilitas: facilities.count || 0,
      guru: people.count || 0,
    },
    publications,
    changes,
    deltas,
  }
}

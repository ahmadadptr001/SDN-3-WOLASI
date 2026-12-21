import 'server-only'
import { pageTitles } from '@/lib/pages'
import { record, type Identity, type Database } from './auth'
import { sections, type Row, type Section } from './catalog'
import {
  type Collection,
  collections,
  isCollection,
  isPage,
  isDirect,
  singleEditor,
  pageEditor,
  collectionEditor,
} from './definitions'
import { dbError, InputError, statistics, valuesFor, type Action } from './validation'
import { removeUpload, savePDF, savePhoto, savePhotoFile, validateRemoval, verifyPageImages } from './storage'

const conflict = () =>
  new InputError('Ada perubahan dari pengelola lain. Muat ulang data sebelum menyimpan kembali.', 409)
const forbidden = () => new InputError('Anda tidak memiliki akses ke tindakan ini.', 403)
const badAction = () => new InputError('Tindakan tidak tersedia untuk bagian ini.')
function checkedRevision(rev: number | undefined): number {
  if (!rev) throw conflict()
  return rev
}
function ensure<T extends { revision: number }>(result: { data: T | null; error: { code: string } | null }) {
  if (result.error) dbError(result.error.code)
  if (!result.data) throw conflict()
  return result.data
}
async function existing(db: Database, section: Collection, action: Action): Promise<Row> {
  const { table, key } = collections[section]
  const { data, error } = await db.from(table).select('*').eq(key, action.id!).maybeSingle()
  if (error) dbError(error.code)
  if (!data || data.revision !== checkedRevision(action.revision)) throw conflict()
  return data
}
async function editMember(viewer: Identity, action: Action) {
  if (viewer.member.role !== 'admin' || action.action !== 'save' || action.id === viewer.member.id)
    throw forbidden()
  const { db } = viewer
  const { password, ...data } = valuesFor(collectionEditor('pengguna', !action.id).fields, action.values)
  let userId = action.id
  let rev: number
  if (userId) {
    const prev = await existing(db, 'pengguna', action)
    if (password) data.change_password = true
    const updated = ensure(
      await db
        .from('wolasi_members')
        .update(data)
        .eq('id', userId)
        .eq('revision', action.revision!)
        .select('revision')
        .maybeSingle(),
    )
    rev = updated.revision
    if (password) {
      const { error } = await db.auth.admin.updateUserById(userId, { password: String(password) })
      if (error) {
        const undone = await db
          .from('wolasi_members')
          .update({
            display_name: prev.display_name,
            active: prev.active,
            role: prev.role,
            change_password: prev.change_password,
          })
          .eq('id', userId)
          .eq('revision', rev)
        if (undone.error)
          throw new InputError('Kata sandi gagal diganti. Periksa status akun sebelum melanjutkan.', 409)
        throw new InputError('Kata sandi ditolak. Muat ulang dan gunakan sandi sementara lain.', 409)
      }
    }
  } else {
    const { data: created, error } = await db.auth.admin.createUser({
      email: String(data.email),
      password: String(password),
      email_confirm: true,
    })
    if (error || !created.user)
      throw new InputError(
        'Akun belum dibuat. Periksa apakah email sudah digunakan dan sandi telah memenuhi ketentuan.',
        409,
      )
    userId = created.user.id
    const added = await db
      .from('wolasi_members')
      .insert({ ...data, id: userId, change_password: true })
      .select('revision')
      .single()
    if (added.error) {
      await db.auth.admin.deleteUser(userId)
      dbError(added.error.code)
    }
    rev = added.data!.revision
  }
  await record(viewer, 'pengguna', action.id ? 'Memperbarui' : 'Menambahkan', 'Akun ' + data.role)
  return { id: userId, revision: rev }
}
async function savePage(viewer: Identity, action: Action, slug: string) {
  if (!isPage(slug) || action.action !== 'save') throw badAction()
  const content = valuesFor(pageEditor(slug).fields, action.values)
  const { db } = viewer
  await verifyPageImages(db, content)
  const query = action.revision
    ? db.from('wolasi_pages').update({ content }).eq('slug', slug).eq('revision', action.revision)
    : db.from('wolasi_pages').insert({ slug, content })
  const result = await query.select('revision').maybeSingle()
  if (result.error?.code === '23505') throw conflict()
  const { revision } = ensure(result)
  await record(viewer, 'halaman', 'Memperbarui', pageTitles[slug])
  return { revision, id: slug }
}

export async function modify(viewer: Identity, section: Section, action: Action, file?: File) {
  const { db, member } = viewer
  if (section === 'pengguna') return editMember(viewer, action)
  if (section === 'halaman' || section === 'beranda')
    return savePage(viewer, action, section === 'beranda' ? 'beranda' : action.id || '')
  if (isDirect(section)) {
    if (action.action !== 'save') throw badAction()
    const data = valuesFor(singleEditor(section).fields, action.values)
    const previous = checkedRevision(action.revision)
    let revision: number
    if (section === 'statistik') {
      const params = Object.fromEntries(
        Object.entries(statistics(action.values, data)).map(([k, v]) => ['p_' + k, v]),
      )
      const result = await db.rpc('wolasi_edit_statistics', { ...params, p_revision: previous })
      if (result.error?.code === '40001') throw conflict()
      if (result.error) dbError(result.error.code)
      revision = result.data
    } else {
      const result = await db
        .from('wolasi_school')
        .update(data)
        .eq('npsn', '40402013')
        .eq('revision', previous)
        .select('revision')
        .maybeSingle()
      revision = ensure(result).revision
    }
    await record(viewer, section, 'Memperbarui', sections[section])
    return { revision }
  }
  if (!isCollection(section)) throw badAction()
  const { table, key } = collections[section]
  if (section === 'pesan' && action.action === 'delete' && member.role !== 'admin') throw forbidden()
  const prev = action.id ? await existing(db, section, action) : null
  const label =
    section === 'pesan'
      ? 'Pesan kontak'
      : String(prev?.title || prev?.name || prev?.decree || sections[section])
  if (action.action === 'delete') {
    if (!action.id || !prev) throw badAction()
    if (section === 'galeri') await validateRemoval(db, action.id)
    ensure(
      await db
        .from(table)
        .delete()
        .eq(key, action.id)
        .eq('revision', action.revision!)
        .select('revision')
        .maybeSingle(),
    )
    if (section === 'galeri') {
      await removeUpload(db, action.id)
      if (prev.edited_file) await removeUpload(db, String(prev.edited_file))
    }
    if (section === 'karya' && prev.attachment) await removeUpload(db, String(prev.attachment))
    await record(viewer, section, 'Menghapus', label)
    return {}
  }
  if (action.action === 'toggle') {
    const field = section === 'pesan' ? 'handled' : 'published'
    if (!prev || !action.id || typeof prev[field] !== 'boolean') throw badAction()
    const value = !prev[field]
    const updated = ensure(
      await db
        .from(table)
        .update({ [field]: value })
        .eq(key, action.id)
        .eq('revision', action.revision!)
        .select('revision')
        .maybeSingle(),
    )
    const verb =
      section === 'pesan'
        ? value
          ? 'Menyelesaikan'
          : 'Membuka kembali'
        : value
          ? 'Menerbitkan'
          : 'Menyembunyikan'
    await record(viewer, section, verb, label)
    return { id: action.id, revision: updated.revision }
  }
  if (section === 'pesan') throw badAction()
  if (section === 'galeri' && !prev && !file)
    throw new InputError('Pilih gambar terlebih dahulu.', 400, 'image')
  const fields = collectionEditor(section, !prev).fields
  // A new crop supplies its own image key after the remaining fields are valid.
  const contentPhoto = section === 'guru' || section === 'fasilitas'
  const data = valuesFor(
    contentPhoto && file ? fields.filter((field) => field.name !== 'image') : fields,
    action.values,
  )
  if (section === 'akreditasi') {
    if (data.issued_on && data.valid_until && data.issued_on > data.valid_until)
      throw new InputError('Masa berlaku tidak boleh mendahului tanggal penetapan.')
    data.rating = String(data.rating).toUpperCase()
  }
  if (section === 'fasilitas' && !prev) data.icon = 'class'
  let upload: string | undefined
  if (section === 'galeri' && file) {
    upload = await savePhotoFile(db, file)
    data[prev ? 'edited_file' : 'image'] = upload
  }
  if (contentPhoto && file) {
    const picture = await savePhoto(db, file, {
      section,
      label: String(section === 'guru' ? data.name : data.title),
      illustration: action.values.is_illustration === true,
    })
    upload = String(picture.image)
    data.image = upload
  }
  if (section === 'karya') {
    if (data.attachment && data.attachment !== prev?.attachment)
      throw new InputError('Unggah PDF terlebih dahulu.')
    if (file) {
      upload = await savePDF(db, file)
      data.attachment = upload
    }
  }
  const query = prev
    ? db.from(table).update(data).eq(key, action.id!).eq('revision', action.revision!)
    : db.from(table).insert(data)
  const result = await query.select('*').maybeSingle()
  // On a transport failure the database may already have committed the change.
  const rejected = result.error ? Boolean(result.error.code) : !result.data
  if (rejected && upload) {
    if (contentPhoto) {
      // Only discard our new, unused draft. Never remove a shared image on conflict.
      const discarded = await db
        .from('wolasi_gallery')
        .delete()
        .eq('image', upload)
        .eq('revision', 1)
        .eq('published', false)
        .select('image')
        .maybeSingle()
      if (discarded.data) await removeUpload(db, upload)
    } else await removeUpload(db, upload)
  }
  const saved = ensure(result)
  if (section === 'galeri' && upload && prev?.edited_file) await removeUpload(db, String(prev.edited_file))
  if (section === 'karya' && prev?.attachment && prev.attachment !== data.attachment)
    await removeUpload(db, String(prev.attachment))
  await record(
    viewer,
    section,
    prev ? 'Memperbarui' : 'Menambahkan',
    String(data.title || data.name || data.decree || label),
  )
  return { id: String(result.data![key]), revision: saved.revision, attachment: data.attachment }
}

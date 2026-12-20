import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'

const data = JSON.parse(await readFile('src/data/content.json', 'utf8'))

const portfolio = JSON.parse(await readFile('src/data/karya.json', 'utf8'))
const pages = JSON.parse(await readFile('src/data/pages.json', 'utf8'))

test('Sampul dan ilustrasi galeri berbeda dari media halaman lain', async () => {
  const gallery = [pages.galeri.image, ...data.gallery.map((item) => item.image)]
  const elsewhere = [
    ...data.facilities,
    ...data.posts,
    ...portfolio.works,
    ...Object.entries(pages)
      .filter(([slug]) => slug !== 'galeri')
      .map(([, page]) => page),
  ].flatMap((item) => [item.image, item.banner, ...(item.slides || [])])
  assert.ok(data.gallery.every((item) => item.is_illustration && item.alt && item.title))
  assert.ok(gallery.every((id) => !elsewhere.includes(id)))
  const files = await Promise.all(gallery.map((id) => readFile('public/images/' + id + '.webp')))
  files.forEach((file, i) => assert.ok(files.slice(0, i).every((other) => !file.equals(other))))
})

test('Angka semester konsisten dan media tersedia', () => {
  const sum = (numbers) => numbers.reduce((a, b) => a + b, 0)
  assert.equal(sum(data.school.students), 146)
  assert.equal(sum(data.school.groups), 7)
  assert.ok(data.school.teachers >= data.school.certified)
  assert.equal(pages.beranda.interval, 6)
  for (const entry of Object.values(pages)) {
    for (const id of [entry.image, entry.banner, ...(entry.slides || [])].filter(Boolean))
      assert.ok(
        [...data.library, ...data.gallery, ...portfolio.gallery].some((g) => g.image === id),
        id,
      )
  }
  for (const group of [
    data.posts,
    [...data.library, ...data.gallery, ...portfolio.gallery],
    data.facilities,
    portfolio.works,
  ]) {
    assert.equal(new Set(group.map((i) => i.slug || i.image)).size, group.length)
    for (const item of group) assert.ok(existsSync('public/images/' + item.image + '.webp'), item.image)
  }
})

// Uji unit SQL di memori proses. Tidak menjalankan server atau membuka port.
test('Instalasi berulang, isolasi draf dan izin kotak masuk', async () => {
  const sql = await readFile('supabase/setup.sql', 'utf8')
  const dashboard = await readFile('supabase/dashboard.sql', 'utf8')
  const revisions = await readFile('supabase/revisions.sql', 'utf8')
  const works = portfolio.works
  const db = new PGlite()
  try {
    await db.exec(
      'create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);',
    )
    for (let i = 0; i < 2; i++) {
      await db.exec(sql)
      await db.exec(dashboard)
      await db.exec(revisions)
    }
    await db.exec(
      "insert into public.wolasi_works(slug,title,category,creator,creator_type,image,excerpt,body,published) values ('draft','Draf','Karya','Sekolah','Sekolah','kelas','Uji',array['Uji'],false);",
    )
    await db.exec(
      "insert into public.wolasi_works(slug,title,category,creator,creator_type,date,image,excerpt,body,published) values ('later','Draf','Karya','Sekolah','Sekolah','2099-01-01','kelas','Uji',array['Uji'],true);",
    )
    const stats =
      "select public.wolasi_save_statistics('Genap 2027',array[1,2,3,4,5,6],array[1,1,1,1,1,1],8,5,7,8,6)"
    await db.exec("insert into public.wolasi_team(name,role) values ('Draf','Guru');")
    await db.exec(
      "insert into public.wolasi_posts(slug,title,category,date,image,excerpt,body,published) values ('future','Uji','Berita','2099-01-01','kelas','Uji',array['Uji'],true);",
    )
    for (const role of ['anon', 'authenticated']) {
      await db.exec('set role ' + role)
      const {
        rows: [{ site }],
      } = await db.query('select public.wolasi_site() site')
      assert.deepEqual(site.school, data.school)
      await assert.rejects(
        db.query('select principal_name, principal_image, welcome_message from public.wolasi_school'),
        /permission denied/,
      )
      assert.equal((await db.query('select npsn from public.wolasi_school')).rows[0].npsn, '40402013')
      assert.deepEqual(site.team, [])
      assert.deepEqual(site.works.map((w) => w.slug).sort(), works.map((w) => w.slug).sort())
      assert.deepEqual(site.pages, {})
      for (const table of ['wolasi_activity', 'wolasi_members'])
        await assert.rejects(db.query('select * from public.' + table), /permission denied/)
      for (const table of ['wolasi_school', 'wolasi_team', 'wolasi_gallery', 'wolasi_works', 'wolasi_pages'])
        await assert.rejects(db.query('delete from public.' + table), /permission denied/)
      await assert.rejects(db.query(stats), /permission denied/)
      for (const key of ['posts', 'gallery', 'facilities']) {
        const visible = site[key].map((row) =>
          Object.fromEntries(
            Object.entries(row).filter(
              ([key]) => !['position', 'published', 'revision', 'school_npsn', 'edited_file'].includes(key),
            ),
          ),
        )
        assert.deepEqual(visible, data[key])
      }
      await assert.rejects(db.query('select * from public.wolasi_inbox'), /permission denied/)
      await assert.rejects(db.query('delete from public.wolasi_posts'), /permission denied/)
      await assert.rejects(
        db.query("insert into public.wolasi_inbox(name) values ('Uji')"),
        /permission denied/,
      )
      await db.exec('reset role')
    }
    await db.exec(
      "begin; set local role service_role; update public.wolasi_school set principal_name='Nama internal',principal_image='kelas',welcome_message='Naskah uji',show_welcome=false",
    )
    for (const role of ['anon', 'authenticated']) {
      await db.exec('set local role ' + role)
      const school = (await db.query("select public.wolasi_site()->'school' as school")).rows[0].school
      assert.equal(school.show_welcome, false)
      for (const field of ['principal_name', 'principal_image', 'welcome_message'])
        assert.equal(school[field], null)
    }
    await db.exec('set local role service_role')
    assert.equal(
      (await db.query('select welcome_message from public.wolasi_school')).rows[0].welcome_message,
      'Naskah uji',
    )
    await db.exec('update public.wolasi_school set show_welcome=true; set local role anon')
    assert.equal(
      (await db.query("select public.wolasi_site()->'school'->>'welcome_message' as message")).rows[0]
        .message,
      'Naskah uji',
    )
    await db.exec('rollback')
    await db.exec('set role anon')
    const ask = (consent = true, message = 'Pertanyaan dari pengujian') =>
      db.query("select public.wolasi_ask('Penguji','tes@example.invalid','Informasi umum',$1,$2) as ok", [
        message,
        consent,
      ])
    await assert.rejects(ask(), /permission denied/)
    await db.exec('reset role; set role service_role')
    const original = await db.query("select slug from public.wolasi_facilities where image='kelas'")
    assert.ok(original.rows.length)
    await db.exec(
      "update public.wolasi_gallery set edited_file='unggah-22222222-2222-4222-8222-222222222222' where image='kelas'",
    )
    assert.deepEqual(
      (await db.query("select slug from public.wolasi_facilities where image='kelas'")).rows,
      original.rows,
    )
    await assert.rejects(
      db.exec(
        "update public.wolasi_gallery set edited_file='dok-22222222-2222-4222-8222-222222222222' where image='kelas'",
      ),
      /check constraint/,
    )
    const edit = stats.replace('save_statistics(', 'edit_statistics(1,')
    assert.equal((await db.query(edit)).rows[0].wolasi_edit_statistics, 2)
    await assert.rejects(db.query(edit), /Versi data/)
    await db.exec(stats)
    await assert.rejects(db.query(stats.replace(',8,5,7,8,6', ',6,5,7,8,6')), /tidak valid/)
    assert.equal((await db.query('select semester from public.wolasi_school')).rows[0].semester, 'Genap 2027')
    await db.exec("insert into public.wolasi_accreditations(year,rating,decree) values(2029,'A','Contoh')")
    assert.equal(
      (await db.query('select accreditation from public.wolasi_school')).rows[0].accreditation,
      'A',
    )
    await db.exec('delete from public.wolasi_accreditations where year=2029')
    assert.equal(
      (await db.query('select accreditation from public.wolasi_school')).rows[0].accreditation,
      'B',
    )
    await db.exec(
      "reset role; insert into auth.users(id) values('8804fe4b-0f0a-4a76-adac-67032a06968b'); set role service_role;",
    )
    await db.exec(
      "insert into public.wolasi_members (id,email,display_name,role) values('8804fe4b-0f0a-4a76-adac-67032a06968b','admin@example.invalid','Admin','admin')",
    )
    await assert.rejects(db.query("update public.wolasi_members set role='operator'"), /admin/)
    await assert.rejects(ask(false), /tidak valid/)
    await assert.rejects(ask(true, '1234567890123456'), /tidak valid/)
    for (const expected of [true, true, true, false]) assert.equal((await ask()).rows[0].ok, expected)
    await db.exec('reset role')
    assert.equal((await db.query('select * from public.wolasi_inbox')).rows.length, 3)
  } finally {
    await db.close()
  }
})

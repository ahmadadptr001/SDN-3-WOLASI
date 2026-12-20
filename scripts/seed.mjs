import { readFile, writeFile } from 'node:fs/promises'

const file = new URL('../supabase/setup.sql', import.meta.url)
const content = JSON.parse(await readFile(new URL('../src/data/content.json', import.meta.url), 'utf8'))
const works = JSON.parse(await readFile(new URL('../src/data/karya.json', import.meta.url), 'utf8'))
const { students, groups, ...profile } = content.school
const recordsByTable = {
  school: [profile],
  grades: students.map((n, i) => ({
    semester: profile.semester,
    grade: i + 1,
    student_count: n,
    group_count: groups[i],
  })),
  accreditations: content.accreditations,
  gallery: [
    ...content.gallery.map((row, i) => ({ ...row, position: i + 1, published: true })),
    ...content.library.map((row, i) => ({ ...row, position: 51 + i, published: false })),
  ],
  facilities: content.facilities.map((row, i) => ({ ...row, position: i + 1, published: true })),
  posts: content.posts.map((row) => ({ ...row, published: true })),
}
const dashboard = new URL('../supabase/dashboard.sql', import.meta.url)
const workTables = {
  gallery: works.gallery.map((row, i) => ({
    ...row,
    category: 'Karya',
    position: 101 + i,
    is_illustration: true,
    published: false,
  })),
  works: works.works.map((row) => ({ ...row, published: true })),
}
async function generate(file, marker, tables) {
  const current = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n')
  if (!current.includes(marker)) throw Error('Penanda tidak ditemukan')
  let sql = current.split(marker)[0] + marker + '\n'
  for (const [table, rows] of Object.entries(tables)) {
    const records = table === 'school' ? rows : rows.map((row) => ({ school_npsn: profile.npsn, ...row }))
    const json = JSON.stringify(records).replaceAll("'", "''")
    sql +=
      '\ninsert into public.wolasi_' +
      table +
      '\nselect * from jsonb_populate_recordset(null::public.wolasi_' +
      table +
      ", '" +
      json +
      "'::jsonb)" +
      '\non conflict do nothing;\n'
  }
  sql += "\nnotify pgrst, 'reload schema';\ncommit;\n"
  if (process.argv.includes('--check')) {
    if (sql !== current.replaceAll('\r\n', '\n')) throw Error('Jalankan node scripts/seed.mjs')
  } else {
    await writeFile(file, sql)
  }
}
await generate(file, '-- DATA AWAL • dihasilkan dari src/data/content.json', recordsByTable)
await generate(dashboard, '-- DATA KARYA • dihasilkan dari src/data/karya.json', workTables)

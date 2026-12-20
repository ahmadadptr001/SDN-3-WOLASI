import { readFile } from 'node:fs/promises'
import { randomUUID, randomBytes } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'

test('PPDB privat, masa buka, verifikasi, koreksi, kuota, daftar ulang dan penghapusan', async () => {
  const db = new PGlite()
  try {
    await db.exec(
      'create role anon; create role authenticated; create role service_role bypassrls;create schema auth; create table auth.users(id uuid primary key);',
    )
    for (const name of ['setup', 'dashboard', 'revisions', 'ppdb', 'ppdb'])
      await db.exec(await readFile('supabase/' + name + '.sql', 'utf8'))
    const scalar = async (sql, values = []) => Object.values((await db.query(sql, values)).rows[0])[0]
    const admin = randomUUID(),
      operator = randomUUID(),
      period = randomUUID()
    const pin = 'a'.repeat(97)
    const files = [
      { key: 'birth', label: 'Akta', track: 'all' },
      { key: 'family', label: 'KK', track: 'all' },
      { key: 'aid', label: 'Bukti afirmasi', track: 'afirmasi' },
    ]
    const token = () => randomBytes(32).toString('hex')
    for (const role of ['anon', 'authenticated']) {
      await db.exec('set role ' + role)
      for (const name of [
        'applications',
        'ppdb_periods',
        'ppdb_sessions',
        'ppdb_limits',
        'ppdb_cleanup',
        'ppdb_events',
        'ppdb_files',
        'ppdb_recoveries',
      ]) {
        await assert.rejects(db.query('select * from public.wolasi_' + name), /permission denied/)
      }
      await assert.rejects(db.query('delete from public.wolasi_ppdb_periods'), /permission denied/)
      await assert.rejects(db.query("select public.wolasi_ppdb_allow('abc',2)"), /permission denied/)
      await assert.rejects(
        db.query("select public.wolasi_ppdb_change(null,null,'submit',null,null,'{}')"),
        /permission denied/,
      )
      for (const statement of [
        "wolasi_ppdb_forgot('a','b')",
        'wolasi_ppdb_decide(null,null,null)',
        'wolasi_ppdb_redeem(null,null)',
        'wolasi_ppdb_login(null,null,null)',
      ]) {
        await assert.rejects(db.query('select public.' + statement), /permission denied/)
      }
      assert.ok(!JSON.stringify(await scalar('select public.wolasi_site()')).includes('pin_hash'))
      await db.exec('reset role')
    }
    await db.query('insert into auth.users(id) values($1),($2)', [admin, operator])
    await db.exec('set role service_role')
    await db.query(
      "insert into public.wolasi_members(id,email,display_name,role,change_password) values($1,'a@example.invalid','A','admin',false),($2,'b@example.invalid','B','operator',false)",
      [admin, operator],
    )
    const throttle = token()
    for (const allowed of [true, true, false])
      assert.equal(await scalar('select public.wolasi_ppdb_allow($1,2)', [throttle]), allowed)
    const today = "(now() at time zone 'Asia/Makassar')::date"
    await db.query(
      "insert into public.wolasi_ppdb_periods(id,year,name,capacity,opens_on,closes_on,correct_until,tracks,requirements) values($1,2027,'Simulasi',1," +
        today +
        '-1,' +
        today +
        '+1,' +
        today +
        "+2,array['domisili','afirmasi'],$2)",
      [period, JSON.stringify(files)],
    )
    const emptyPeriod = randomUUID()
    await db.query(
      `insert into public.wolasi_ppdb_periods(id,year,name,capacity,opens_on,closes_on,correct_until,tracks,requirements)
       select $1,year,'Periode kosong',capacity,opens_on,closes_on,correct_until,tracks,requirements
       from public.wolasi_ppdb_periods where id=$2`,
      [emptyPeriod, period],
    )
    const removePeriod = (id, revision) =>
      db.query('delete from public.wolasi_ppdb_periods where id=$1 and revision=$2 returning id', [
        id,
        revision,
      ])
    assert.equal((await removePeriod(emptyPeriod, 2)).rows.length, 0)
    assert.deepEqual((await removePeriod(emptyPeriod, 1)).rows, [{ id: emptyPeriod }])
    assert.equal((await removePeriod(emptyPeriod, 1)).rows.length, 0)
    async function create(name, track = 'domisili', version = null) {
      const id = randomUUID(),
        session = token()
      await db.query(
        "insert into public.wolasi_applications(id,period_id,code,pin_hash,track,child_name,birth_place,birth_date,gender,address,guardian_name,relationship,phone,email,period_revision) values($1,$2,$3,$4,$5,$6,'Aoma','2019-05-06','P','Alamat uji coba','Wali Contoh','Wali','628111111111','wali@example.invalid',coalesce($7,(select revision from public.wolasi_ppdb_periods where id=$2)))",
        [id, period, 'WLS-2027-' + randomBytes(6).toString('hex').toUpperCase(), pin, track, name, version],
      )
      await db.query('insert into public.wolasi_ppdb_sessions(token_hash,application_id) values($1,$2)', [
        session,
        id,
      ])
      return { id, session, revision: 1 }
    }
    await assert.rejects(create('Calon satu'), /closed/)
    await db.exec('update public.wolasi_ppdb_periods set enabled=true')
    await assert.rejects(create('Beda jadwal', 'domisili', 1), /conflict/)
    const one = await create('Calon satu', 'afirmasi')
    await assert.rejects(removePeriod(period, 2), (error) => ['23001', '23503'].includes(error.code))
    assert.equal(await scalar('select count(*)::int from public.wolasi_applications'), 1)
    const two = await create('Calon dua')
    await assert.rejects(create('calon SATU'), /unique constraint/)
    await assert.rejects(create('jalur lain', 'mutasi'), /invalid/)
    await assert.rejects(
      db.exec("update public.wolasi_ppdb_periods set tracks=array['domisili']"),
      /locked_period/,
    )
    async function act(a, action, data = {}, actor = null) {
      const next = await scalar('select public.wolasi_ppdb_change($1,$2,$3,$4,$5,$6)', [
        a.id,
        a.revision,
        action,
        actor,
        actor ? null : a.session,
        JSON.stringify(data),
      ])
      a.revision = next
    }
    const upload = (a, kind) =>
      act(a, 'upload', {
        kind,
        object_path: a.id + '/' + randomUUID() + '.webp',
        mime: 'image/webp',
        size_bytes: 125,
      })
    const review = async (a, kind, status = 'valid', note = '', actor = operator) => {
      const file = await scalar(
        'select id from public.wolasi_ppdb_files where application_id=$1 and kind=$2',
        [a.id, kind],
      )
      await act(a, 'review', { file, status, note }, actor)
    }
    await assert.rejects(act({ ...one, session: two.session }, 'submit'), /denied/)
    await assert.rejects(act(one, 'verify'), /denied/)
    await assert.rejects(upload(two, 'aid'), /invalid/)
    const stale = { ...one }
    await upload(one, 'birth')
    await assert.rejects(upload(stale, 'family'), /conflict/)
    await upload(one, 'family')
    await assert.rejects(act(one, 'submit'), /incomplete/)
    await upload(one, 'aid')
    await act(one, 'submit')
    await assert.rejects(act(one, 'accept', {}, admin), /state/)
    await assert.rejects(act(one, 'verify', {}, operator), /unverified/)
    await assert.rejects(upload(one, 'aid'), /closed/)
    await review(one, 'birth')
    await review(one, 'family')
    await assert.rejects(review(one, 'aid', 'invalid'), /note/)
    await review(one, 'aid', 'invalid', 'Berkas kurang jelas')
    await act(one, 'return', { note: 'Unggah ulang bukti afirmasi' }, operator)
    await assert.rejects(act(one, 'submit'), /incomplete/)
    await assert.rejects(upload(one, 'birth'), /locked_file/)
    await upload(one, 'aid')
    assert.equal(await scalar('select count(*)::int from public.wolasi_ppdb_cleanup'), 1)
    await act(one, 'submit')
    await review(one, 'aid')
    await act(one, 'verify', {}, operator)
    await act(one, 'accept', {}, admin)
    await assert.rejects(act(one, 'enroll', {}, operator), /enrollment/)
    await act(one, 'enroll', { originals: true }, operator)
    assert.equal(
      await scalar('select status from public.wolasi_applications where id=$1', [one.id]),
      'enrolled',
    )
    for (const kind of ['birth', 'family']) await upload(two, kind)
    await act(two, 'submit')
    for (const kind of ['birth', 'family']) await review(two, kind)
    await act(two, 'verify', {}, admin)
    await assert.rejects(act(two, 'accept', {}, operator), /capacity/)
    await act(two, 'reserve', {}, operator)
    await assert.rejects(act(two, 'reopen', { note: 'Periksa ulang' }, operator), /denied/)
    await assert.rejects(act(two, 'link_email', { email: 'other@example.invalid' }, operator), /denied/)
    await act(two, 'reject', { note: 'Daya tampung telah terpenuhi' }, admin)
    await act(two, 'reopen', { note: 'Perlu peninjauan ulang' }, admin)
    await act(two, 'verify', {}, admin)
    await db.exec('update public.wolasi_ppdb_periods set capacity=2')
    await act(two, 'accept', {}, operator)
    await assert.rejects(db.exec('update public.wolasi_ppdb_periods set capacity=1'), /capacity/)
    await act(two, 'withdraw')
    await assert.rejects(act(two, 'purge', {}, operator), /denied/)
    await act(two, 'purge', {}, admin)
    assert.equal(
      await scalar('select count(*)::int from public.wolasi_ppdb_files where application_id=$1', [two.id]),
      0,
    )
    assert.equal(
      await scalar('select count(*)::int from public.wolasi_ppdb_sessions where application_id=$1', [two.id]),
      0,
    )
    assert.equal(await scalar('select count(*)::int from public.wolasi_ppdb_cleanup'), 3)
    // Akun lama dapat melengkapi alamat email satu kali setelah konfirmasi petugas.
    await db.query("update public.wolasi_applications set email='' where id=$1", [one.id])
    await act(one, 'link_email', { email: 'wali@example.invalid' }, operator)
    await assert.rejects(act(one, 'link_email', { email: 'pengganti@example.invalid' }, admin), /denied/)
    const code = await scalar('select code from public.wolasi_applications where id=$1', [one.id])
    const countRecoveries = () => scalar('select count(*)::int from public.wolasi_ppdb_recoveries')
    const rowId = () => scalar('select id from public.wolasi_ppdb_recoveries')
    const forgot = (email) => scalar('select public.wolasi_ppdb_forgot($1,$2)', [code, email])
    const decide = (id, actor, hash) =>
      scalar('select public.wolasi_ppdb_decide($1,$2,$3)', [id, actor, hash])
    const redeem = (hash) => scalar('select public.wolasi_ppdb_redeem($1,$2)', [hash, 'b'.repeat(97)])
    const login = (hash) => scalar('select public.wolasi_ppdb_login($1,$2,$3)', [one.id, hash, token()])
    const email = 'wali@example.invalid'
    assert.ok(await forgot('lain@example.invalid'))
    assert.equal(await countRecoveries(), 0)
    assert.ok(await forgot(email))
    const request = await rowId()
    assert.ok(await forgot(email))
    assert.equal(await rowId(), request)
    assert.equal(await redeem(token()), false)
    await assert.rejects(decide(request, randomUUID(), token()), /denied/)
    const first = token(),
      second = token()
    assert.equal(await decide(request, operator, first), email)
    await assert.rejects(decide(request, admin, second), /conflict/)
    const rotated = await rowId()
    await forgot(email)
    assert.equal(await rowId(), rotated)
    assert.equal(await decide(rotated, admin, second), email)
    assert.equal(await redeem(first), false)
    await db.exec("update public.wolasi_ppdb_recoveries set expires_at=now()-interval '1 minute'")
    assert.equal(await redeem(second), false)
    await forgot(email)
    const canceled = token()
    await decide(await rowId(), admin, canceled)
    await decide(await rowId(), operator, null)
    assert.equal(await redeem(canceled), false)
    assert.equal(await countRecoveries(), 0)
    await forgot(email)
    const replaced = token()
    await decide(await rowId(), admin, replaced)
    const nextHash = 'c'.repeat(97)
    await act(one, 'pin', { pin_hash: nextHash })
    assert.equal(await redeem(replaced), false)
    assert.equal(await login(pin), false)
    assert.equal(await login(nextHash), true)
    await forgot(email)
    const final = token()
    await decide(await rowId(), operator, final)
    assert.ok(await redeem(final))
    assert.equal(await redeem(final), false)
    assert.equal(await countRecoveries(), 0)
    assert.equal(
      await scalar('select count(*)::int from public.wolasi_ppdb_sessions where application_id=$1', [one.id]),
      0,
    )
    assert.equal(await login(nextHash), false)
    assert.equal(await login('b'.repeat(97)), true)
    assert.equal(
      await scalar('select status from public.wolasi_applications where id=$1', [one.id]),
      'enrolled',
    )
    await db.exec('update public.wolasi_ppdb_periods set enabled=false')
    await assert.rejects(create('Pendaftaran setelah tutup'), /closed/)
  } finally {
    await db.close()
  }
})

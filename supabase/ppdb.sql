-- Penerimaan kelas I. Jalankan sesudah revisions.sql. Tidak membuat periode aktif.
begin;

create table if not exists public.wolasi_ppdb_periods (
  id uuid primary key default gen_random_uuid(),
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  year integer not null check (year between 2020 and 2200),
  name text not null check (length(btrim(name)) between 1 and 70),
  enabled boolean not null default false,
  opens_on date not null, closes_on date not null, correct_until date not null,
  announce_on date, enroll_until date,
  capacity integer not null check (capacity between 1 and 5000),
  tracks text[] not null check(cardinality(tracks) between 1 and 3 and tracks <@ array['domisili','afirmasi','mutasi']),
  requirements jsonb not null check(jsonb_typeof(requirements)='array' and jsonb_array_length(requirements) between 1 and 12),
  instructions text not null default '' check(length(instructions)<=1800),
  revision integer not null default 1,
  check (opens_on<=closes_on and closes_on<=correct_until and (announce_on is null or announce_on>=correct_until)
    and (enroll_until is null or enroll_until>=coalesce(announce_on,correct_until)))
);
create unique index if not exists wolasi_ppdb_active on public.wolasi_ppdb_periods(enabled) where enabled;
create unique index if not exists wolasi_ppdb_name on public.wolasi_ppdb_periods(year,lower(btrim(name)));

create table if not exists public.wolasi_applications (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.wolasi_ppdb_periods(id) on delete restrict,
  code text not null unique check(code ~ '^WLS-[0-9]{4}-[0-9A-F]{12}$'),
  pin_hash text not null check(length(pin_hash) between 90 and 200),
  track text not null check(track in ('domisili','afirmasi','mutasi')),
  child_name text not null check(length(child_name) between 2 and 120),
  birth_place text not null check(length(birth_place) between 2 and 90),
  birth_date date not null,
  gender text not null check(gender in ('L','P')),
  address text not null check(length(address) between 8 and 450),
  guardian_name text not null check(length(guardian_name) between 2 and 120),
  relationship text not null check(relationship in ('Ayah','Ibu','Wali')),
  phone text not null check(phone ~ '^62[0-9]{8,13}$'),
  consented_at timestamptz not null default now(),
  consent_version text not null default 'ppdb-1' check(consent_version='ppdb-1'),
  created_at timestamptz not null default now(),
  submitted_at timestamptz, updated_at timestamptz not null default now(),
  status text not null default 'draft' check(status in ('draft','submitted','revision','verified','accepted','reserve','rejected','enrolled','withdrawn')),
  revision integer not null default 1
);
-- Baris lama belum memiliki alamat email. Hanya panitia yang dapat melengkapinya.
alter table public.wolasi_applications
  add column if not exists email text not null default '' check(length(email)<=254 and email=lower(btrim(email))),
  add column if not exists period_revision integer check(period_revision>0);
alter table public.wolasi_applications drop constraint if exists wolasi_applications_consent_version_check;
alter table public.wolasi_applications add constraint wolasi_applications_consent_version_check check(consent_version in ('ppdb-1','ppdb-2'));
alter table public.wolasi_applications alter column consent_version set default 'ppdb-2';

-- Satu permintaan aktif per pengajuan. Email tujuan hanya dibaca dari pendaftaran.
create table if not exists public.wolasi_ppdb_recoveries (
 id uuid primary key default gen_random_uuid(),
 application_id uuid not null unique references public.wolasi_applications(id) on delete cascade,
 state text not null default 'pending' check(state in ('pending','approved')),
 token_hash text unique check(token_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '48 hours',
 check ((state='approved')=(token_hash is not null))
);
create index if not exists wolasi_ppdb_recovery_end on public.wolasi_ppdb_recoveries(expires_at);

create unique index if not exists wolasi_application_duplicate on public.wolasi_applications
  (period_id, lower(btrim(child_name)), birth_date, phone) where status<>'withdrawn';
create index if not exists wolasi_application_list on public.wolasi_applications(period_id,status,updated_at desc);

create table if not exists public.wolasi_ppdb_files (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.wolasi_applications(id) on delete cascade,
  kind text not null check(kind ~ '^[a-z][a-z0-9_-]{0,39}$'),
  object_path text not null unique,
  mime text not null check(mime in ('application/pdf','image/webp')),
  size_bytes integer not null check(size_bytes between 1 and 4194304),
  status text not null default 'pending' check(status in ('pending','valid','invalid')),
  note text not null default '' check(length(note)<=600),
  checked_by uuid references public.wolasi_members(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique(application_id,kind),
  check (object_path ~ ('^'||application_id::text||'/[a-f0-9-]{36}[.](webp|pdf)$'))
);
create index if not exists wolasi_ppdb_checked on public.wolasi_ppdb_files(checked_by);

create table if not exists public.wolasi_ppdb_events (
  id bigint generated always as identity primary key,
  application_id uuid not null references public.wolasi_applications(id) on delete cascade,
  actor_id uuid references public.wolasi_members(id) on delete set null,
  action text not null, status text not null, note text not null default '' check(length(note)<=1200),
  visible boolean not null default true, created_at timestamptz not null default now()
);
create index if not exists wolasi_ppdb_timeline on public.wolasi_ppdb_events(application_id, id desc);
create index if not exists wolasi_ppdb_actor on public.wolasi_ppdb_events(actor_id);
create table if not exists public.wolasi_ppdb_sessions (
  token_hash text primary key check(length(token_hash)=64),
  application_id uuid not null references public.wolasi_applications(id) on delete cascade,
  expires_at timestamptz not null default now()+interval '20 minutes'
);
create index if not exists wolasi_ppdb_session on public.wolasi_ppdb_sessions(application_id);
create index if not exists wolasi_ppdb_session_end on public.wolasi_ppdb_sessions(expires_at);
create table if not exists public.wolasi_ppdb_limits (
  bucket text primary key check(length(bucket)=64),
  hits integer not null, expires_at timestamptz not null
);
create index if not exists wolasi_ppdb_limit_end on public.wolasi_ppdb_limits(expires_at);
create table if not exists public.wolasi_ppdb_cleanup (
  object_path text primary key check(object_path ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}[.](webp|pdf)$'),
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['wolasi_ppdb_periods','wolasi_applications','wolasi_ppdb_files',
      'wolasi_ppdb_events','wolasi_ppdb_sessions','wolasi_ppdb_limits','wolasi_ppdb_cleanup','wolasi_ppdb_recoveries'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public, anon, authenticated',t);
    execute format('grant select, insert, update, delete on public.%I to service_role',t);
  end loop;
end $$;
revoke all on sequence public.wolasi_ppdb_events_id_seq from public, anon, authenticated;
grant usage,select on sequence public.wolasi_ppdb_events_id_seq to service_role;

-- Pembatasan lintas proses. Kunci dibentuk di server, tanpa alamat IP atau PIN mentah.
create or replace function public.wolasi_ppdb_allow(p_bucket text,p_limit integer) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare n integer;
begin
  delete from public.wolasi_ppdb_limits where expires_at<=now();
  delete from public.wolasi_ppdb_recoveries where expires_at<=now();
  delete from public.wolasi_ppdb_sessions where expires_at<=now();
  insert into public.wolasi_ppdb_limits(bucket,hits,expires_at) values(p_bucket,1,now()+interval '15 minutes')
  on conflict (bucket) do update set hits=public.wolasi_ppdb_limits.hits+1 returning hits into n;
  return n<=p_limit;
end $$;
revoke all on function public.wolasi_ppdb_allow(text,integer) from public, anon, authenticated;
grant execute on function public.wolasi_ppdb_allow(text,integer) to service_role;

create or replace function public.wolasi_check_period() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
 if old.year<>new.year or old.tracks<>new.tracks or old.requirements<>new.requirements then
   if exists(select 1 from public.wolasi_applications where period_id=old.id) then
     raise exception 'locked_period' using errcode='P0001';
   end if;
 end if;
 if new.capacity<(select count(*) from public.wolasi_applications where period_id=old.id and status in ('accepted','enrolled')) then
    raise exception 'capacity' using errcode='P0001';
 end if;
 new.revision:=old.revision+1;
 return new;
end $$;
revoke all on function public.wolasi_check_period() from public,anon,authenticated;
drop trigger if exists wolasi_check_period on public.wolasi_ppdb_periods;
create trigger wolasi_check_period before update on public.wolasi_ppdb_periods
 for each row execute function public.wolasi_check_period();

create or replace function public.wolasi_check_application() returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
 p public.wolasi_ppdb_periods;
 today date := (now() at time zone 'Asia/Makassar')::date;
begin
 select * into p from public.wolasi_ppdb_periods where id=new.period_id for update;
 if not found or not p.enabled or today not between p.opens_on and p.closes_on then
   raise exception 'closed' using errcode='P0001';
 end if;
 if new.period_revision is distinct from p.revision then raise exception 'conflict' using errcode='P0001'; end if;
 if new.email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then raise exception 'invalid' using errcode='P0001'; end if;
 if not (new.track=any(p.tracks)) or new.birth_date>=today or new.status<>'draft' then
   raise exception 'invalid' using errcode='P0001';
 end if;
 return new;
end $$;
revoke all on function public.wolasi_check_application() from public,anon,authenticated;
drop trigger if exists wolasi_check_application on public.wolasi_applications;
create trigger wolasi_check_application before insert on public.wolasi_applications
 for each row execute function public.wolasi_check_application();

-- Perubahan satu pengajuan, validasi kuota, dan pencatatan riwayat berjalan dalam satu transaksi.
create or replace function public.wolasi_ppdb_change(
 p_id uuid,p_revision integer,p_action text,p_actor uuid,p_session text,p_data jsonb
) returns integer language plpgsql security invoker set search_path = ''
as $$
declare
 a public.wolasi_applications;
 p public.wolasi_ppdb_periods;
 f public.wolasi_ppdb_files;
 today date := (now() at time zone 'Asia/Makassar')::date;
 staff_role text;
 detail text:=btrim(coalesce(p_data->>'note',''));
 event_name text;
 show_event boolean:=true;
 next_status text;
 required_keys text[];
 next_revision integer;
begin
 select * into a from public.wolasi_applications where id=p_id for update;
 if not found or a.revision is distinct from p_revision then raise exception 'conflict' using errcode='P0001'; end if;
 if p_action in ('family','upload','submit','withdraw','pin') then
   if p_actor is not null or not exists(select 1 from public.wolasi_ppdb_sessions
     where token_hash=p_session and application_id=p_id and expires_at>now()) then
      raise exception 'denied' using errcode='P0001';
   end if;
 else
   select role into staff_role from public.wolasi_members where id=p_actor and active and not change_password for share;
   if not found then raise exception 'denied' using errcode='P0001'; end if;
 end if;
 select * into strict p from public.wolasi_ppdb_periods where id=a.period_id for update;
 select array_agg(req->>'key') into required_keys from jsonb_array_elements(p.requirements) req where req->>'track' in ('all',a.track);
 if coalesce(cardinality(required_keys),0)=0 then raise exception 'invalid' using errcode='P0001'; end if;
 next_status:=a.status;
 if p_action in ('family','upload','submit') then
   if not ((a.status='draft' and p.enabled and today between p.opens_on and p.closes_on)
      or (a.status='revision' and today<=p.correct_until)) then
      raise exception 'closed' using errcode='P0001';
   end if;
 end if;

 case p_action
 when 'family' then
   if p_data->>'email' is distinct from a.email or (p_data->>'birth_date')::date>=today then raise exception 'invalid' using errcode='P0001'; end if;
   update public.wolasi_applications set child_name=p_data->>'child_name',birth_place=p_data->>'birth_place',
     birth_date=(p_data->>'birth_date')::date, gender=p_data->>'gender',address=p_data->>'address',
     guardian_name=p_data->>'guardian_name',relationship=p_data->>'relationship',phone=p_data->>'phone'
     where id=p_id;
   if a.status='revision' then
     update public.wolasi_ppdb_files set status='pending',checked_by=null,note='',updated_at=now()
     where application_id=p_id and status='valid';
     event_name:='Data keluarga diperbarui';
   end if;
 when 'upload' then
   if not ((p_data->>'kind')=any(required_keys)) then raise exception 'invalid' using errcode='P0001'; end if;
   select * into f from public.wolasi_ppdb_files where application_id=p_id and kind=p_data->>'kind';
   if found then
      if a.status='revision' and f.status='valid' then raise exception 'locked_file' using errcode='P0001'; end if;
      insert into public.wolasi_ppdb_cleanup(object_path) values(f.object_path) on conflict do nothing;
      delete from public.wolasi_ppdb_files where id=f.id;
   end if;
   insert into public.wolasi_ppdb_files(application_id,kind,object_path,mime,size_bytes)
   values(p_id,p_data->>'kind',p_data->>'object_path',p_data->>'mime',(p_data->>'size_bytes')::int);
 when 'submit' then
   if exists(select 1 from unnest(required_keys) k where not exists(
     select 1 from public.wolasi_ppdb_files where application_id=p_id and kind=k and status<>'invalid'
   )) then raise exception 'incomplete' using errcode='P0001'; end if;
   next_status:='submitted';
   event_name:=case when a.status='draft' then 'Pendaftaran dikirim' else 'Perbaikan dikirim' end;
 when 'review' then
   if a.status<>'submitted' or coalesce(p_data->>'status','') not in ('valid','invalid') then raise exception 'state' using errcode='P0001'; end if;
   if p_data->>'status'='invalid' and length(detail)<5 then raise exception 'note' using errcode='P0001'; end if;
   update public.wolasi_ppdb_files set status=p_data->>'status',note=detail,checked_by=p_actor,updated_at=now()
     where application_id=p_id and id=(p_data->>'file')::uuid returning * into f;
   if not found then raise exception 'conflict' using errcode='P0001'; end if;
   event_name:=(select req->>'label' from jsonb_array_elements(p.requirements) req where req->>'key'=f.kind)
      || case when f.status='valid' then ' sesuai' else ' perlu perbaikan' end;
   show_event:=false;
 when 'return' then
   if a.status<>'submitted' then raise exception 'state' using errcode='P0001'; end if;
   if today>p.correct_until then raise exception 'deadline' using errcode='P0001'; end if;
   if length(detail)<5 then raise exception 'note' using errcode='P0001'; end if;
   next_status:='revision'; event_name:='Panitia meminta perbaikan';
 when 'verify' then
   if a.status<>'submitted' then raise exception 'state' using errcode='P0001'; end if;
   if exists(select 1 from unnest(required_keys) k where not exists(
      select 1 from public.wolasi_ppdb_files where application_id=p_id and kind=k and status='valid'
   )) then raise exception 'unverified' using errcode='P0001'; end if;
   next_status:='verified'; event_name:='Semua berkas terverifikasi';
 when 'accept','reserve','reject' then
   if a.status not in ('verified','reserve') or (p_action='reserve' and a.status='reserve') then raise exception 'state' using errcode='P0001'; end if;
   if p_action='accept' and p.capacity<=(select count(*) from public.wolasi_applications where period_id=p.id and status in ('accepted','enrolled')) then
     raise exception 'capacity' using errcode='P0001';
   end if;
   if p_action='reject' and length(detail)<5 then raise exception 'note' using errcode='P0001'; end if;
   next_status:=case p_action when 'accept' then 'accepted' when 'reserve' then 'reserve' else 'rejected' end;
   event_name:=case p_action when 'accept' then 'Calon murid diterima' when 'reserve' then 'Masuk daftar cadangan' else 'Calon murid tidak diterima' end;
 when 'enroll' then
   if a.status<>'accepted' or (p.announce_on is not null and today<p.announce_on) or
     (p.enroll_until is not null and today>p.enroll_until) or p_data->>'originals' is distinct from 'true' then
      raise exception 'enrollment' using errcode='P0001';
   end if;
   next_status:='enrolled';event_name:='Daftar ulang dikonfirmasi';
 when 'reopen' then
   if staff_role<>'admin' or a.status not in ('verified','accepted','rejected','reserve','enrolled') then raise exception 'denied' using errcode='P0001'; end if;
   if length(detail)<5 then raise exception 'note' using errcode='P0001'; end if;
   next_status:='submitted';event_name:='Peninjauan ulang oleh panitia';
 when 'withdraw','cancel' then
   if a.status in ('withdrawn','rejected','enrolled') or (p_action='cancel' and a.status='draft') then raise exception 'state' using errcode='P0001'; end if;
   if p_action='cancel' and length(detail)<5 then raise exception 'note' using errcode='P0001'; end if;
   next_status:='withdrawn';event_name:=case when p_action='withdraw' then 'Ditarik oleh keluarga' else 'Dibatalkan oleh panitia' end;
 when 'link_email' then
   if a.email<>'' or coalesce(p_data->>'email','') !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then
     raise exception 'denied' using errcode='P0001';
   end if;
   update public.wolasi_applications set email=p_data->>'email' where id=p_id;
   event_name:='Email wali ditambahkan oleh panitia';
 when 'pin' then
   update public.wolasi_applications set pin_hash=p_data->>'pin_hash' where id=p_id;
   delete from public.wolasi_ppdb_sessions where application_id=p_id;
   delete from public.wolasi_ppdb_recoveries where application_id=p_id;
   event_name:='PIN diganti oleh keluarga';
 when 'purge' then
   if staff_role<>'admin' or a.status not in ('draft','withdrawn','rejected','enrolled') or
    (a.status in ('rejected','enrolled') and (p.enabled or today<=coalesce(p.enroll_until,p.announce_on,p.correct_until))) then
    raise exception 'denied' using errcode='P0001';
   end if;
   insert into public.wolasi_ppdb_cleanup(object_path) select object_path from public.wolasi_ppdb_files where application_id=p_id on conflict do nothing;
   delete from public.wolasi_applications where id=p_id;
   return 0;
 else
   raise exception 'invalid' using errcode='P0001';
 end case;
 update public.wolasi_applications set status=next_status,updated_at=now(),
   submitted_at=case when p_action='submit' then coalesce(submitted_at,now()) else submitted_at end,
   revision=revision+1 where id=p_id returning revision into next_revision;
 if event_name is not null then
   insert into public.wolasi_ppdb_events(application_id,actor_id,action,status,note,visible)
      values(p_id,p_actor,event_name,next_status,detail,show_event);
 end if;
 return next_revision;
end $$;
revoke all on function public.wolasi_ppdb_change(uuid,integer,text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.wolasi_ppdb_change(uuid,integer,text,uuid,text,jsonb) to service_role;

-- Mengunci data saat masuk agar penggantian PIN juga mencabut sesi yang baru dibuat.
create or replace function public.wolasi_ppdb_login(p_id uuid,p_hash text,p_session text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 perform 1 from public.wolasi_applications where id=p_id and pin_hash=p_hash for share;
 if not found then return false; end if;
 insert into public.wolasi_ppdb_sessions(application_id,token_hash) values(p_id,p_session);
 return true;
end $$;

-- Respons sama untuk data yang cocok, tidak cocok, maupun sudah memiliki permintaan.
create or replace function public.wolasi_ppdb_forgot(p_code text,p_email text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 insert into public.wolasi_ppdb_recoveries(application_id)
 select id from public.wolasi_applications
 where code=p_code and email=p_email and email<>'' for share
 on conflict(application_id) do update set id=gen_random_uuid(),state='pending',token_hash=null,
   created_at=now(),expires_at=now()+interval '48 hours'
   where public.wolasi_ppdb_recoveries.expires_at<=now();
 return true;
end $$;

-- Setiap persetujuan mengganti ID permohonan dan token untuk mencegah aksi ganda.
create or replace function public.wolasi_ppdb_decide(p_id uuid,p_actor uuid,p_hash text)
returns text language plpgsql security invoker set search_path = '' as $$
declare
 a public.wolasi_applications;
 prior text;
 label text;
begin
 select * into a from public.wolasi_applications
 where id=(select application_id from public.wolasi_ppdb_recoveries where id=p_id) for update;
 if not found or a.email='' then raise exception 'conflict' using errcode='P0001'; end if;
 perform 1 from public.wolasi_members
 where id=p_actor and active and not change_password and role in ('admin','operator') for share;
 if not found then raise exception 'denied' using errcode='P0001'; end if;
 select state into prior from public.wolasi_ppdb_recoveries
 where id=p_id and application_id=a.id and expires_at>now() for update;
 if not found then raise exception 'conflict' using errcode='P0001'; end if;
 if p_hash is null then
   delete from public.wolasi_ppdb_recoveries where id=p_id;
   label:=case when prior='approved' then 'Tautan pemulihan PIN dicabut' else 'Pemulihan PIN ditolak' end;
 else
   update public.wolasi_ppdb_recoveries set id=gen_random_uuid(),state='approved',token_hash=p_hash,
     expires_at=now()+interval '30 minutes' where id=p_id;
   label:=case when prior='approved' then 'Tautan pemulihan PIN diperbarui' else 'Pemulihan PIN disetujui' end;
 end if;
 insert into public.wolasi_ppdb_events(application_id,actor_id,action,status,visible)
   values(a.id,p_actor,label,a.status,false);
 return a.email;
end $$;

-- Penukaran tautan, pergantian PIN, pencabutan seluruh sesi dan riwayat bersifat atomik.
create or replace function public.wolasi_ppdb_redeem(p_hash text,p_pin text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
 a public.wolasi_applications;
begin
 select * into a from public.wolasi_applications
 where id=(select application_id from public.wolasi_ppdb_recoveries where token_hash=p_hash) for update;
 if not found then return false; end if;
 delete from public.wolasi_ppdb_recoveries
 where application_id=a.id and state='approved' and token_hash=p_hash and expires_at>now();
 if not found then return false; end if;
 update public.wolasi_applications set pin_hash=p_pin,revision=revision+1,updated_at=now() where id=a.id;
 delete from public.wolasi_ppdb_sessions where application_id=a.id;
 insert into public.wolasi_ppdb_events(application_id,action,status)
 values(a.id,'PIN dipulihkan melalui email wali',a.status);
 return true;
end $$;

revoke all on function public.wolasi_ppdb_login(uuid,text,text), public.wolasi_ppdb_forgot(text,text),
  public.wolasi_ppdb_decide(uuid,uuid,text),public.wolasi_ppdb_redeem(text,text) from public,anon,authenticated;
grant execute on function public.wolasi_ppdb_login(uuid,text,text), public.wolasi_ppdb_forgot(text,text),
  public.wolasi_ppdb_decide(uuid,uuid,text),public.wolasi_ppdb_redeem(text,text) to service_role;

notify pgrst,'reload schema';
commit;

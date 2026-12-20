-- Dashboard SD Negeri 3 Wolasi. Jalankan sesudah skema dasar.
begin;

create table if not exists public.wolasi_members (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null check (length(btrim(display_name)) between 1 and 90),
  role text not null check (role in ('admin','operator')),
  active boolean not null default true,
  change_password boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.wolasi_activity (
  id bigint generated always as identity primary key,
  actor_id uuid references public.wolasi_members(id) on delete set null,
  section text not null, action text not null, label text not null,
  created_at timestamptz not null default now()
);
create index if not exists wolasi_activity_created on public.wolasi_activity(created_at desc);
create index if not exists wolasi_activity_actor on public.wolasi_activity(actor_id);

create table if not exists public.wolasi_pages (
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content)='object')
);
create table if not exists public.wolasi_works (
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  title text not null, category text not null, creator text not null,
  creator_type text not null check (creator_type in ('Murid','Guru','Sekolah')),
  date date, image text not null references public.wolasi_gallery(image) on update cascade,
  excerpt text not null, body text[] not null,
  url text check (url like 'https://%'),
  attachment text check (attachment ~ '^dok-[a-f0-9-]+$'),
  is_example boolean not null default false,
  published boolean not null default false
);
create index if not exists wolasi_works_image on public.wolasi_works(image);
create index if not exists wolasi_works_date on public.wolasi_works(date desc);

alter table public.wolasi_school
  add column if not exists principal_image text references public.wolasi_gallery(image) on update cascade,
  add column if not exists logo text references public.wolasi_gallery(image) on update cascade,
  add column if not exists founding_year integer not null default 1977,
  add column if not exists school_type text not null default 'Sekolah dasar negeri',
  add column if not exists authority text not null default 'Pemerintah Daerah',
  add column if not exists show_welcome boolean not null default true;
alter table public.wolasi_gallery add column if not exists is_illustration boolean not null default true;
alter table public.wolasi_gallery add column if not exists edited_file text
  check (edited_file ~ '^unggah-[a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12}$' and edited_file <> image);
create index if not exists wolasi_school_logo on public.wolasi_school(logo);
create index if not exists wolasi_school_principal_image on public.wolasi_school(principal_image);

alter table public.wolasi_members enable row level security;
alter table public.wolasi_activity enable row level security;
alter table public.wolasi_pages enable row level security;
alter table public.wolasi_works enable row level security;

revoke all on public.wolasi_members, public.wolasi_activity, public.wolasi_pages, public.wolasi_works
  from public, anon, authenticated;
grant select on public.wolasi_pages, public.wolasi_works to anon, authenticated;
drop policy if exists wolasi_read on public.wolasi_pages;
create policy wolasi_read on public.wolasi_pages for select to anon, authenticated using (true);
drop policy if exists wolasi_read on public.wolasi_works;
create policy wolasi_read on public.wolasi_works for select to anon, authenticated
  using (published and (date is null or date <= (now() at time zone 'Asia/Makassar')::date));

-- Layanan server memverifikasi akun aktif pada setiap permintaan.
grant select, insert, update, delete on
  public.wolasi_team, public.wolasi_accreditations, public.wolasi_posts, public.wolasi_facilities,
  public.wolasi_gallery, public.wolasi_works, public.wolasi_pages
  to service_role;
grant select, insert, update on public.wolasi_members to service_role;
grant select, insert on public.wolasi_activity to service_role;
grant select, update on public.wolasi_school to service_role;
grant select, insert, update on public.wolasi_grades to service_role;
grant select, update, delete on public.wolasi_inbox to service_role;
grant usage, select on sequence public.wolasi_activity_id_seq, public.wolasi_team_id_seq to service_role;

-- Selalu pertahankan satu admin aktif. Perubahan hak akses diserialkan.
create or replace function public.wolasi_protect_admin() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.active and old.role='admin' and (new.role<>'admin' or not new.active) then
    perform pg_advisory_xact_lock(40402013);
    if not exists (select 1 from public.wolasi_members where active and role='admin' and id<>old.id) then
      raise exception 'Setidaknya satu admin harus tetap aktif.' using errcode='23514';
    end if;
  end if;
  return new;
end
$$;
revoke all on function public.wolasi_protect_admin() from public,anon,authenticated;
drop trigger if exists wolasi_keep_admin on public.wolasi_members;
create trigger wolasi_keep_admin before update on public.wolasi_members
for each row execute function public.wolasi_protect_admin();

-- Simpan enam tingkat kelas dan ubah semester dalam satu transaksi.
create or replace function public.wolasi_save_statistics(
  p_semester text, p_students integer[], p_groups integer[], p_teachers integer,
  p_staff integer, p_certified integer, p_graduates integer, p_classrooms integer
) returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if length(btrim(p_semester)) not between 1 and 70 or cardinality(p_students)<>6 or cardinality(p_groups)<>6
     or least(p_staff,p_teachers,p_graduates,p_certified,p_classrooms)<0
     or p_teachers<greatest(p_certified,p_graduates) then
    raise exception 'Statistik tidak valid.' using errcode='23514';
  end if;
  insert into public.wolasi_grades (school_npsn,semester,grade,student_count,group_count)
    select '40402013',btrim(p_semester),i,p_students[i],p_groups[i] from generate_series(1,6) i
    on conflict(school_npsn,semester,grade) do update
      set student_count=excluded.student_count, group_count=excluded.group_count;
  update public.wolasi_school set semester=btrim(p_semester),teachers=p_teachers,staff=p_staff,
    certified=p_certified,graduates=p_graduates,classrooms=p_classrooms where npsn='40402013';
end $$;
revoke all on function public.wolasi_save_statistics(text,integer[],integer[],integer,integer,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.wolasi_save_statistics(text,integer[],integer[],integer,integer,integer,integer,integer) to service_role;

-- Sinkronkan stempel dengan penetapan terkini.
create or replace function public.wolasi_sync_rating() returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
  latest record;
begin
  select rating,year into latest from public.wolasi_accreditations where school_npsn='40402013' order by year desc limit 1;
  if not found then raise exception 'Riwayat akreditasi tidak boleh kosong.' using errcode='23514'; end if;
  update public.wolasi_school set accreditation=latest.rating,accreditation_year=latest.year where npsn='40402013';
  return null;
end $$;
revoke all on function public.wolasi_sync_rating() from public,anon,authenticated;
drop trigger if exists wolasi_rating_changed on public.wolasi_accreditations;
create trigger wolasi_rating_changed after insert or update or delete on public.wolasi_accreditations
for each row execute function public.wolasi_sync_rating();

create index if not exists wolasi_works_school on public.wolasi_works(school_npsn);
create index if not exists wolasi_pages_school on public.wolasi_pages(school_npsn);

-- Hanya kolom profil yang terbuka untuk dibaca langsung. Sambutan mengikuti sakelar terbit.
revoke select on public.wolasi_school from public, anon, authenticated;
grant select (
  npsn, name, tagline, intro, address, region, phone, email, latitude, longitude,
  accreditation, accreditation_year, land_sqm, semester, teachers, staff, certified,
  graduates, classrooms, schedule, curriculum, admission_url, admission_note, logo,
  founding_year, school_type, authority, show_welcome
) on public.wolasi_school to anon, authenticated;

create schema if not exists wolasi_private;
revoke all on schema wolasi_private from public, anon, authenticated;
grant usage on schema wolasi_private to anon, authenticated;

-- Tidak menerima argumen. Hanya mengembalikan sambutan yang disetujui untuk beranda.
create or replace function wolasi_private.visible_welcome() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'principal_name', case when show_welcome then principal_name end,
    'principal_image', case when show_welcome then principal_image end,
    'welcome_message', case when show_welcome then welcome_message end
  ) from public.wolasi_school where npsn = '40402013';
$$;
revoke all on function wolasi_private.visible_welcome() from public, anon, authenticated;
grant execute on function wolasi_private.visible_welcome() to anon, authenticated;

create or replace function public.wolasi_site() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'school', (select to_jsonb(s) || wolasi_private.visible_welcome() || jsonb_build_object(
      'students', (select jsonb_agg(g.student_count order by g.grade) from public.wolasi_grades g where g.school_npsn = s.npsn and g.semester = s.semester),
      'groups', (select jsonb_agg(g.group_count order by g.grade) from public.wolasi_grades g where g.school_npsn = s.npsn and g.semester = s.semester)
    ) from (select
      npsn, name, tagline, intro, address, region, phone, email, latitude, longitude,
      accreditation, accreditation_year, land_sqm, semester, teachers, staff, certified,
      graduates, classrooms, schedule, curriculum, admission_url, admission_note, logo,
      founding_year, school_type, authority, show_welcome
      from public.wolasi_school where npsn = '40402013') s),
    'accreditations', coalesce((select jsonb_agg(a order by a.year desc) from public.wolasi_accreditations a), '[]'::jsonb),
    'facilities', coalesce((select jsonb_agg(f order by f.position, f.title) from public.wolasi_facilities f), '[]'::jsonb),
    'gallery', coalesce((select jsonb_agg(g order by g.position, g.title) from public.wolasi_gallery g), '[]'::jsonb),
    'posts', coalesce((select jsonb_agg(p order by p.date desc, p.title) from public.wolasi_posts p), '[]'::jsonb),
    'pages', coalesce((select jsonb_object_agg(p.slug,p.content) from public.wolasi_pages p), '{}'::jsonb),
    'works', coalesce((select jsonb_agg(w order by w.date desc nulls last,w.title) from public.wolasi_works w), '[]'::jsonb),
    'team', coalesce((select jsonb_agg(t order by t.position, t.name) from public.wolasi_team t), '[]'::jsonb)
  );
$$;
revoke all on function public.wolasi_site() from public;
grant execute on function public.wolasi_site() to anon, authenticated;

-- DATA KARYA • dihasilkan dari src/data/karya.json

insert into public.wolasi_gallery
select * from jsonb_populate_recordset(null::public.wolasi_gallery, '[{"school_npsn":"40402013","image":"karya-kolase","title":"Kolase sawah dan sekolah","alt":"Lapisan kertas hijau membentuk pematang sawah dan bukit di belakang sekolah beratap merah.","category":"Karya","position":101,"is_illustration":true,"published":false},{"school_npsn":"40402013","image":"karya-puisi","title":"Ilustrasi Pagi di Aoma","alt":"Lukisan cat air burung kecil di dahan dan embun di ujung daun saat matahari terbit.","category":"Karya","position":102,"is_illustration":true,"published":false},{"school_npsn":"40402013","image":"karya-pecahan","title":"Lingkaran pecahan","alt":"Lingkaran kertas berwarna dipotong menjadi dua, tiga dan empat bagian yang sama.","category":"Karya","position":103,"is_illustration":true,"published":false}]'::jsonb)
on conflict do nothing;

insert into public.wolasi_works
select * from jsonb_populate_recordset(null::public.wolasi_works, '[{"school_npsn":"40402013","slug":"belajar-pecahan-dengan-kertas","title":"Satu Lingkaran, Banyak Bagian","category":"Media belajar","creator":"Guru kelas","creator_type":"Guru","image":"karya-pecahan","excerpt":"Mengenal setengah, sepertiga, dan seperempat lewat permainan menyusun potongan kertas.","body":["Siapkan empat lingkaran dari kertas dengan ukuran yang sama. Sisihkan satu lingkaran utuh sebagai pembanding. Gunakan warna yang berbeda untuk setiap lingkaran agar potongannya mudah dikenali.","Bagi lingkaran kedua menjadi dua bagian yang sama besar, lingkaran ketiga menjadi tiga, dan yang terakhir menjadi empat. Guru dapat menandai garis pembagi sebelum mengajak anak menggunting.","Letakkan satu potong dari setiap warna di atas lingkaran utuh. Potongan mana yang paling besar? Coba tutup satu bagian setengah dengan potongan seperempat. Berapa potong yang dibutuhkan?"],"date":null,"url":null,"attachment":null,"is_example":true,"published":true},{"school_npsn":"40402013","slug":"pagi-di-aoma","title":"Pagi di Aoma","category":"Puisi","creator":"Murid kelas V","creator_type":"Murid","image":"karya-puisi","excerpt":"Sepenggal puisi tentang suara yang menemani perjalanan ke sekolah.","body":["Burung kecil di ujung dahan,\\nsiapa yang membangunkanmu?\\nSaat aku mengikat tali sepatu,\\nkau sudah bernyanyi sejak tadi.","Ada embun di daun pisang,\\nada matahari di dalamnya.\\nKusapa pelan, ia pun jatuh,\\nmembawa langit ke tanah merah.","Di tikungan, kudengar bel.\\nTemanku melambaikan tangan.\\nBurung kecil, sampai nanti,\\nsekarang giliranku bernyanyi."],"date":null,"url":null,"attachment":null,"is_example":true,"published":true},{"school_npsn":"40402013","slug":"sawah-di-balik-sekolah","title":"Sawah di Balik Sekolah","category":"Seni rupa","creator":"Kelompok seni kelas IV","creator_type":"Murid","image":"karya-kolase","excerpt":"Potongan kertas sisa disusun berlapis menjadi pemandangan bukit, sawah, dan sekolah.","body":["Kolase ini dimulai dari selembar kertas biru untuk langit. Sobekan kertas hijau tua menjadi bukit di kejauhan, lalu potongan yang lebih terang disusun berjajar menjadi petak-petak sawah.","Atap sekolah dibuat dari satu potong kertas merah yang dilipat. Ujung kertas dibiarkan sedikit terangkat agar bayangannya terlihat saat terkena cahaya.","Untuk mencobanya di rumah, kumpulkan potongan kertas bekas yang masih bersih. Susun dahulu tanpa lem. Geser letak pohon dan bangunan sampai menemukan susunan yang kamu sukai."],"date":null,"url":null,"attachment":null,"is_example":true,"published":true}]'::jsonb)
on conflict do nothing;

notify pgrst, 'reload schema';
commit;

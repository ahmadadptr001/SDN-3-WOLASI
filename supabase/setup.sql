-- SD Negeri 3 Wolasi • Jalankan satu kali di SQL Editor Supabase online.
-- Menjalankan ulang tidak menimpa konten yang sudah ada.
begin;

create table if not exists public.wolasi_school (
  npsn text primary key check (npsn = '40402013'),
  name text not null, tagline text not null, intro text not null,
  address text not null, region text not null, phone text not null, email text not null,
  latitude double precision not null, longitude double precision not null,
  accreditation text not null, accreditation_year integer not null,
  land_sqm integer not null, semester text not null,
  teachers integer not null, staff integer not null, certified integer not null, graduates integer not null,
  classrooms integer not null, schedule text not null, curriculum text not null,
  admission_url text check (admission_url like 'https://%'), admission_note text
);
-- Isi kedua kolom dengan materi yang disetujui untuk ditayangkan.
alter table public.wolasi_school
  add column if not exists principal_name text,
  add column if not exists welcome_message text;
create table if not exists public.wolasi_grades (
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  semester text not null, grade smallint not null check (grade between 1 and 6),
  student_count integer not null check (student_count >= 0), group_count integer not null check (group_count >= 0),
  primary key (school_npsn,semester,grade)
);
create table if not exists public.wolasi_accreditations (
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  year integer not null, decree text not null, rating text not null, score integer,
  issued_on date, valid_until date, primary key (school_npsn,year)
);
create table if not exists public.wolasi_gallery (
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  image text primary key, title text not null, category text not null, alt text not null,
  position integer not null default 100, published boolean not null default false
);
create table if not exists public.wolasi_facilities (
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  slug text primary key, title text not null, image text not null references public.wolasi_gallery(image) on update cascade, metric text not null,
  intro text not null, body text[] not null,
  icon text not null check (icon in ('books','monitor','class','tree','wifi')),
  position integer not null default 100, published boolean not null default false
);
create table if not exists public.wolasi_posts (
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  slug text primary key, title text not null, category text not null, date date not null,
  image text not null references public.wolasi_gallery(image) on update cascade, excerpt text not null, body text[] not null,
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  published boolean not null default false
);
create table if not exists public.wolasi_team (
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  id bigint generated always as identity primary key, name text not null,
  role text not null, image text references public.wolasi_gallery(image) on update cascade on delete set null, position integer not null default 100, published boolean not null default false
);

-- Akses publik hanya untuk data yang disetujui pengelola.
do $$
declare
  tab text;
begin
  foreach tab in array array['wolasi_school','wolasi_grades','wolasi_accreditations','wolasi_facilities','wolasi_gallery','wolasi_posts','wolasi_team'] loop
    execute format('alter table public.%I enable row level security', tab);
    execute format('revoke all on table public.%I from public, anon, authenticated', tab);
    execute format('grant select on table public.%I to anon, authenticated', tab);
    execute format('drop policy if exists wolasi_read on public.%I', tab);
    execute format('create policy wolasi_read on public.%I for select to anon, authenticated using (%s)', tab,
      case when tab in ('wolasi_school', 'wolasi_grades', 'wolasi_accreditations') then 'true'
           when tab = 'wolasi_posts' then 'published and date <= (now() at time zone ''Asia/Makassar'')::date'
           else 'published' end);
  end loop;
end
$$;

-- Satu permintaan untuk seluruh halaman. Hak pemanggil dan RLS tetap berlaku.
create or replace function public.wolasi_site() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'school', (select to_jsonb(s) || jsonb_build_object(
      'students', (select jsonb_agg(g.student_count order by g.grade) from public.wolasi_grades g where g.school_npsn = s.npsn and g.semester = s.semester),
      'groups', (select jsonb_agg(g.group_count order by g.grade) from public.wolasi_grades g where g.school_npsn = s.npsn and g.semester = s.semester)
    ) from public.wolasi_school s where npsn = '40402013'),
    'accreditations', coalesce((select jsonb_agg(a order by a.year desc) from public.wolasi_accreditations a), '[]'::jsonb),
    'facilities', coalesce((select jsonb_agg(f order by f.position, f.title) from public.wolasi_facilities f), '[]'::jsonb),
    'gallery', coalesce((select jsonb_agg(g order by g.position, g.title) from public.wolasi_gallery g), '[]'::jsonb),
    'posts', coalesce((select jsonb_agg(p order by p.date desc, p.title) from public.wolasi_posts p), '[]'::jsonb),
    'team', coalesce((select jsonb_agg(t order by t.position, t.name) from public.wolasi_team t), '[]'::jsonb)
  );
$$;

-- Tidak ada kebijakan baca atau tulis langsung untuk pengunjung.
create table if not exists public.wolasi_inbox (
  school_npsn text not null default '40402013' references public.wolasi_school(npsn),
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(), name text not null,
  email text not null, topic text not null, message text not null,
  consent boolean not null check (consent),
  handled boolean not null default false
);
alter table public.wolasi_inbox enable row level security;
revoke all on table public.wolasi_inbox from public, anon, authenticated;
create index if not exists wolasi_inbox_email_date on public.wolasi_inbox (email,created_at desc);

create or replace function public.wolasi_ask(
  p_name text, p_email text, p_topic text, p_message text, p_consent boolean
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
begin
  if p_consent is not true or p_name is null or p_email is null or p_message is null or p_topic is null
    or length(btrim(p_name)) not between 2 and 80 or p_name ~ '[<>[:cntrl:]]'
    or length(v_email) > 200 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or p_topic not in ('Informasi umum','Penerimaan murid baru','Kegiatan belajar','Kunjungan sekolah','Koreksi informasi')
    or length(btrim(p_message)) not between 15 and 1500 or p_message ~ '[0-9]{16,}'
  then
    raise exception 'Pesan tidak valid' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('wolasi:' || v_email, 0));
  if (select count(*) from public.wolasi_inbox where email = v_email and created_at > now() - interval '15 minutes') >= 3 then
    return false;
  end if;

  insert into public.wolasi_inbox(name,email,topic,message,consent)
    values (btrim(p_name), v_email, p_topic, btrim(p_message), true);
  return true;
end
$$;
revoke all on function public.wolasi_site(), public.wolasi_ask(text,text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.wolasi_site() to anon, authenticated;
grant execute on function public.wolasi_ask(text,text,text,text,boolean) to service_role;
create index if not exists wolasi_posts_image on public.wolasi_posts(image);
create index if not exists wolasi_facilities_image on public.wolasi_facilities(image);
create index if not exists wolasi_team_image on public.wolasi_team(image);
create index if not exists wolasi_posts_school on public.wolasi_posts(school_npsn);
create index if not exists wolasi_facilities_school on public.wolasi_facilities(school_npsn);
create index if not exists wolasi_team_school on public.wolasi_team(school_npsn);
create index if not exists wolasi_gallery_school on public.wolasi_gallery(school_npsn);
create index if not exists wolasi_inbox_school on public.wolasi_inbox(school_npsn);

-- DATA AWAL • dihasilkan dari src/data/content.json

insert into public.wolasi_school
select * from jsonb_populate_recordset(null::public.wolasi_school, '[{"npsn":"40402013","name":"SD Negeri 3 Wolasi","tagline":"Belajar · Berkarya · Berprestasi","intro":"SD Negeri 3 Wolasi adalah sekolah dasar negeri di Desa Aoma, Konawe Selatan. Sejak 1977, sekolah ini menjadi tempat anak-anak Wolasi belajar dan tumbuh bersama.","address":"Jl. Poros Kendari–Punggaluku, RT 3/RW 3, Desa Aoma","region":"Kec. Wolasi, Kab. Konawe Selatan, Sulawesi Tenggara 93878","email":"sdn3wolasikonsel@gmail.com","phone":"0823-4652-5093","latitude":-4.1743,"longitude":122.512,"accreditation":"B","accreditation_year":2024,"land_sqm":7456,"semester":"Gasal 2026/2027","teachers":9,"staff":5,"certified":8,"graduates":9,"classrooms":6,"schedule":"Pagi, 6 hari per minggu","curriculum":"Kurikulum Merdeka","admission_url":null,"admission_note":null,"principal_name":null,"welcome_message":null,"principal_image":null,"logo":null,"founding_year":1977,"school_type":"Sekolah dasar negeri","authority":"Pemerintah Daerah","show_welcome":true}]'::jsonb)
on conflict do nothing;

insert into public.wolasi_grades
select * from jsonb_populate_recordset(null::public.wolasi_grades, '[{"school_npsn":"40402013","semester":"Gasal 2026/2027","grade":1,"student_count":30,"group_count":1},{"school_npsn":"40402013","semester":"Gasal 2026/2027","grade":2,"student_count":16,"group_count":1},{"school_npsn":"40402013","semester":"Gasal 2026/2027","grade":3,"student_count":26,"group_count":1},{"school_npsn":"40402013","semester":"Gasal 2026/2027","grade":4,"student_count":22,"group_count":1},{"school_npsn":"40402013","semester":"Gasal 2026/2027","grade":5,"student_count":29,"group_count":2},{"school_npsn":"40402013","semester":"Gasal 2026/2027","grade":6,"student_count":23,"group_count":1}]'::jsonb)
on conflict do nothing;

insert into public.wolasi_accreditations
select * from jsonb_populate_recordset(null::public.wolasi_accreditations, '[{"school_npsn":"40402013","year":2024,"decree":"104/BAN-PDM/SK/2024","rating":"B","score":null,"issued_on":null,"valid_until":null},{"school_npsn":"40402013","year":2019,"decree":"750/BAN-SM/SK/2019","rating":"B","score":84,"issued_on":"2019-09-09","valid_until":"2024-09-09"},{"school_npsn":"40402013","year":2014,"decree":"53/KEP/BAP-SM/SULTRA/2014","rating":"B","score":null,"issued_on":"2014-12-07","valid_until":null}]'::jsonb)
on conflict do nothing;

insert into public.wolasi_gallery
select * from jsonb_populate_recordset(null::public.wolasi_gallery, '[{"school_npsn":"40402013","image":"galeri-kebun","title":"Menanam bersama","category":"Lingkungan","alt":"Dua murid menanam bibit cabai di pot kecil di halaman sekolah.","is_illustration":true,"position":1,"published":true},{"school_npsn":"40402013","image":"galeri-lukis","title":"Warna-warni sawah","category":"Kegiatan","alt":"Seorang murid melukis hamparan sawah dan pegunungan dengan cat air.","is_illustration":true,"position":2,"published":true},{"school_npsn":"40402013","image":"galeri-pramuka","title":"Simpul pertama","category":"Kegiatan","alt":"Tiga anggota pramuka berlatih mengikat tongkat bambu dengan tali.","is_illustration":true,"position":3,"published":true},{"school_npsn":"40402013","image":"galeri-musik","title":"Seirama dengan angklung","category":"Kegiatan","alt":"Murid-murid memainkan angklung mengikuti aba-aba guru di kelas.","is_illustration":true,"position":4,"published":true},{"school_npsn":"40402013","image":"galeri-baca","title":"Sudut baca kelas","category":"Fasilitas","alt":"Buku bergambar, bantal, dan tikar anyaman tersusun di sudut baca dekat jendela.","is_illustration":true,"position":5,"published":true},{"school_npsn":"40402013","image":"galeri-olahraga","title":"Reli di halaman sekolah","category":"Kegiatan","alt":"Dua murid bermain bulu tangkis di halaman sekolah.","is_illustration":true,"position":6,"published":true},{"school_npsn":"40402013","image":"galeri-sains","title":"Mengamati kecambah","category":"Kegiatan","alt":"Seorang murid mengamati daun kecambah dengan kaca pembesar.","is_illustration":true,"position":7,"published":true},{"school_npsn":"40402013","image":"galeri-cuci-tangan","title":"Tempat cuci tangan","category":"Fasilitas","alt":"Deretan keran dan sabun cuci tangan di samping taman sekolah.","is_illustration":true,"position":8,"published":true},{"school_npsn":"40402013","image":"galeri-batik","title":"Belajar batik jumputan","category":"Kegiatan","alt":"Murid membuka kain jumputan bermotif lingkaran biru dan kuning.","is_illustration":true,"position":9,"published":true},{"school_npsn":"40402013","image":"galeri-cerita","title":"Saatnya mendongeng","category":"Kegiatan","alt":"Guru bercerita kepada murid sambil memainkan boneka tangan.","is_illustration":true,"position":10,"published":true},{"school_npsn":"40402013","image":"galeri-koridor","title":"Cahaya pagi di selasar","category":"Fasilitas","alt":"Sinar matahari membentuk bayangan tiang di sepanjang selasar kelas.","is_illustration":true,"position":11,"published":true},{"school_npsn":"40402013","image":"galeri-taman","title":"Tamu kecil di taman","category":"Lingkungan","alt":"Seekor kupu-kupu hinggap di bunga sepatu merah di taman sekolah.","is_illustration":true,"position":12,"published":true},{"school_npsn":"40402013","image":"galeri-sampul","title":"Pameran kecil di sekolah","category":"Lingkungan","alt":"Seorang murid melihat deretan gambar berwarna yang dipajang di selasar sekolah.","is_illustration":true,"position":51,"published":false},{"school_npsn":"40402013","image":"upacara","title":"Menghormati Merah Putih","category":"Kegiatan","alt":"Murid berseragam merah putih memberi hormat menghadap bendera.","is_illustration":true,"position":52,"published":false},{"school_npsn":"40402013","image":"sekolah","title":"Suasana pagi di sekolah","category":"Lingkungan","alt":"Deretan kelas dan bendera Merah Putih di halaman sekolah.","is_illustration":true,"position":53,"published":false},{"school_npsn":"40402013","image":"belajar","title":"Belajar bersama guru","category":"Kegiatan","alt":"Seorang guru mendampingi dua murid mengerjakan latihan.","is_illustration":true,"position":54,"published":false},{"school_npsn":"40402013","image":"perpustakaan","title":"Waktu untuk membaca","category":"Fasilitas","alt":"Rak buku dan meja baca yang diterangi cahaya matahari.","is_illustration":true,"position":55,"published":false},{"school_npsn":"40402013","image":"kelas","title":"Ruang belajar","category":"Fasilitas","alt":"Meja dan kursi kayu yang menghadap papan tulis di kelas.","is_illustration":true,"position":56,"published":false},{"school_npsn":"40402013","image":"laboratorium","title":"Mengenal komputer","category":"Fasilitas","alt":"Ilustrasi ruang belajar komputer dan meja praktik.","is_illustration":true,"position":57,"published":false},{"school_npsn":"40402013","image":"literasi","title":"Bersama teman sekelas","category":"Kegiatan","alt":"Sekelompok murid berdiri bersama di halaman sekolah.","is_illustration":true,"position":58,"published":false},{"school_npsn":"40402013","image":"halaman","title":"Halaman sekolah","category":"Lingkungan","alt":"Pemandangan halaman dengan pepohonan dan tiang bendera.","is_illustration":true,"position":59,"published":false},{"school_npsn":"40402013","image":"bergabung","title":"Semangat hari pertama","category":"Kegiatan","alt":"Anak-anak berseragam sekolah berjalan bersama sambil tersenyum.","is_illustration":true,"position":60,"published":false}]'::jsonb)
on conflict do nothing;

insert into public.wolasi_facilities
select * from jsonb_populate_recordset(null::public.wolasi_facilities, '[{"school_npsn":"40402013","slug":"perpustakaan","title":"Perpustakaan","image":"perpustakaan","metric":"1 ruang","intro":"Tempat mencari bacaan, menjelajahi cerita, dan belajar menggunakan buku sebagai sumber informasi.","body":["Di perpustakaan, anak dapat mulai dari topik yang mereka sukai. Membaca bergantian, menebak akhir cerita, lalu menceritakan kembali dengan kata-kata sendiri membantu anak memahami isi bacaan.","Data sarana sekolah mencatat satu ruang perpustakaan dalam kondisi baik. Hubungi sekolah untuk mengetahui jam layanan serta cara meminjam dan mengembalikan buku."],"icon":"books","position":1,"published":true},{"school_npsn":"40402013","slug":"laboratorium-komputer","title":"Laboratorium Komputer","image":"laboratorium","metric":"1 ruang","intro":"Ruang untuk mengenal perangkat komputer dan mempraktikkan keterampilan digital dasar.","body":["Kegiatan yang bisa dilakukan di laboratorium antara lain mengenali bagian komputer, belajar mengetik, dan membuat dokumen sederhana dengan bimbingan guru.","Sekolah Kita mencatat satu ruang laboratorium komputer dalam kondisi baik. Ketersediaan perangkat dan jadwal praktik setiap kelas dapat ditanyakan langsung kepada guru."],"icon":"monitor","position":2,"published":true},{"school_npsn":"40402013","slug":"ruang-kelas","title":"Ruang Kelas","image":"kelas","metric":"6 ruang","intro":"Ruang belajar bagi murid kelas I hingga VI untuk membaca, berhitung, berdiskusi, dan bekerja dalam kelompok.","body":["Sekolah Kita mencatat enam ruang kelas dalam kondisi baik. Pada semester gasal 2026/2027, murid terbagi dalam tujuh rombongan belajar. Kelas V memiliki dua rombongan belajar.","Kegiatan belajar berlangsung pada pagi hari selama enam hari dalam seminggu. Hubungi sekolah untuk memastikan ruangan dan jadwal kelas anak Anda."],"icon":"class","position":3,"published":true},{"school_npsn":"40402013","slug":"lingkungan-sekolah","title":"Lingkungan Sekolah","image":"halaman","metric":"7.456 m²","intro":"Lingkungan belajar di Desa Aoma, di tepi jalur yang menghubungkan Kendari dengan Punggaluku.","body":["Luas lahan sekolah tercatat 7.456 meter persegi. Angka ini mencakup seluruh lahan beserta area bangunan. Ruang di luar kelas dapat dimanfaatkan untuk mengamati alam dan belajar bersama.","Sekolah terhubung ke jaringan listrik PLN. Untuk kunjungan pertama, gunakan titik lokasi di halaman kontak dan konfirmasikan waktu kedatangan terlebih dahulu."],"icon":"tree","position":4,"published":true},{"school_npsn":"40402013","slug":"koneksi-internet","title":"Akses Internet","image":"belajar","metric":"Sarana digital","intro":"Panduan penggunaan jaringan dan perangkat untuk kegiatan belajar.","body":["Materi bacaan digital, peta, dan video pembelajaran dapat melengkapi penjelasan guru di kelas. Saat anak belajar menggunakan internet, pendampingan guru dan orang tua tetap penting.","Ketersediaan internet di sekolah perlu dikonfirmasi. Tanyakan kepada guru tentang akses jaringan dan izin membawa perangkat pribadi sebelum kegiatan berlangsung."],"icon":"wifi","position":5,"published":true}]'::jsonb)
on conflict do nothing;

insert into public.wolasi_posts
select * from jsonb_populate_recordset(null::public.wolasi_posts, '[{"school_npsn":"40402013","slug":"bimtek-literasi-numerasi","title":"SD Negeri 3 Wolasi Ikuti Bimtek Literasi dan Numerasi","category":"Berita","date":"2026-09-06","image":"literasi","excerpt":"Enam sekolah di Konawe Selatan bertemu untuk berbagi cara mengajar dan memanfaatkan teknologi di kelas.","body":["Pada Minggu, 6 September 2026, SMAN 8 Konawe Selatan menjadi tuan rumah bimbingan teknis literasi dan numerasi. SD Negeri 3 Wolasi termasuk dalam enam sekolah yang mengikuti kegiatan Gugus IV tersebut.","Dalam pembagian materi yang diberitakan media setempat, SD Negeri 3 Wolasi mendapat tiga jam pelajaran untuk mengenal cara mengoperasikan papan interaktif digital (PID). Materi lain dalam pertemuan ini mencakup pembuatan konten digital dan perencanaan pembelajaran interaktif.","Di ruang kelas, papan interaktif dapat dipakai untuk menandai bagian penting dari bacaan atau mengajak anak menyusun angka dan bentuk. Guru dan murid dapat mengamati proses penyelesaian soal bersama-sama."],"sources":[["Kilas Sultra","https://kilassultra.com/tingkatkan-mutu-pendidikan-enam-sekolah-gelar-bimtek-literasi-numerasi/"],["Pena Faktual","https://penafaktual.com/sman-8-konsel-jadi-tuan-rumah-bimtek-literasi-numerasi-gugus-iv/"],["Kemendikdasmen tentang PID","https://www.kemendikdasmen.go.id/siaran-pers/14714-penggunaan-ifp-lahirkan-inovasi-pembelajaran-di-ruang-kelas"]],"published":true},{"school_npsn":"40402013","slug":"persiapan-masuk-kelas-satu","title":"Panduan Orang Tua untuk Masuk Kelas I SD","category":"Pengumuman","date":"2025-02-28","image":"bergabung","excerpt":"Kenali ketentuan usia, dokumen dasar, dan cara menanyakan jadwal penerimaan murid baru.","body":["Sistem Penerimaan Murid Baru (SPMB) menjadi acuan nasional bagi keluarga yang akan mendaftarkan anak ke sekolah dasar. Tanggal pada arsip ini merujuk pada pengundangan peraturan nasional.","Untuk kelas I, usia dihitung pada 1 Juli tahun berjalan. Anak yang berusia tujuh tahun ke atas diprioritaskan. Anak berusia enam tahun sudah dapat mendaftar. Ada pengecualian dengan syarat khusus yang dijelaskan dalam Pasal 11.","Siapkan bukti usia dan dokumen sesuai jalur penerimaan. Tanyakan jadwal, wilayah penerimaan, dan kanal pendaftaran kepada sekolah terlebih dahulu. Hindari mengirimkan dokumen kependudukan anak ke formulir kontak."],"sources":[["Permendikdasmen No. 3 Tahun 2025","https://peraturan.bpk.go.id/Download/376799/Permendikdasmen-no-3-tahun-2025.pdf#page=6"],["Sosialisasi SPMB 2026","https://obj.pauddasmen.id/pub-kom/Sosialisasi_SPMB_2026_307874832e.pdf"]],"published":true},{"school_npsn":"40402013","slug":"dari-sdn-2-aoma","title":"Dari SDN 2 Aoma Menjadi SD Negeri 3 Wolasi","category":"Arsip","date":"2012-11-27","image":"sekolah","excerpt":"Nama sekolah berubah pada 2012. Jejaknya di Desa Aoma dapat ditelusuri hingga tahun 1977.","body":["Di Desa Aoma, nama SDN 2 Aoma tercatat dalam daftar sekolah yang berdiri pada 1977. Nomor pokok sekolahnya, 40402013, masih menjadi identitas SD Negeri 3 Wolasi hingga kini.","Pada 27 November 2012, Bupati Konawe Selatan menetapkan peraturan tentang penataan nama sekolah di kabupaten tersebut. Untuk sekolah dasar negeri, penomoran mengikuti urutan tahun berdiri dalam setiap kecamatan.","Dalam lampiran Kecamatan Wolasi, SDN 2 Aoma mendapat nama SDN 3 Wolasi. Keterangan ini dapat membantu alumni yang menjumpai nama lama di arsip pendidikan mereka."],"sources":[["Perbup Konawe Selatan No. 10 Tahun 2012","https://peraturan.bpk.go.id/Download/9279/Perbup%20Konsel%20No.%2010%20Tahun%202012.pdf#page=15"],["Referensi Kemendikdasmen","https://referensi.data.kemendikdasmen.go.id/satpen/detail/40402013"]],"published":true}]'::jsonb)
on conflict do nothing;

notify pgrst, 'reload schema';
commit;

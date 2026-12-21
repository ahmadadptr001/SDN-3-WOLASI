![SD Negeri 3 Wolasi di Desa Aoma, Konawe Selatan](docs/panduan/banner.svg)

# Portal sekolah dan penerimaan murid baru

Situs **SD Negeri 3 Wolasi** mengenalkan sekolah, menampilkan karya siswa dan guru, serta membantu keluarga mendaftarkan anak ke kelas I. Orang tua bisa mencari informasi, mengirim berkas, dan memantau status pendaftaran dari rumah. Panitia dapat memeriksa setiap pengajuan dan memberi tahu wali bila ada berkas yang perlu diperbaiki.

| Pengguna | Manfaat |
| --- | --- |
| Orang tua dan calon murid | Melihat jadwal dan syarat, mendaftar dari ponsel, memperbaiki berkas, lalu mengecek hasil dengan nomor pendaftaran dan PIN. |
| Siswa, guru, dan masyarakat | Menjelajahi fasilitas, galeri, karya, dan berita. Peta menampilkan rute serta perkiraan perjalanan ke sekolah. |
| Admin dan operator | Memperbarui halaman sekolah tanpa menyunting kode, menjawab pesan, dan mengelola penerimaan dari satu dashboard. |

**Panduan** &nbsp; [Instalasi](#1-siapkan-proyek) · [Konfigurasi](#2-isi-konfigurasi) · [Supabase](#3-siapkan-supabase) · [Jalankan](#4-jalankan-situs) · [Akses](#hak-akses) · [PPDB](#penerimaan-kelas-i) · [Pemeriksaan](#pemeriksaan)

## 1. Siapkan proyek

![git clone mengunduh proyek ke folder SDN-3-WOLASI dan npm ci memasang dependensi di node_modules](docs/panduan/instalasi.svg)

Siapkan [Git](https://git-scm.com/downloads) dan [Node.js](https://nodejs.org/) **22.16 atau lebih baru** beserta npm. Buka terminal di folder tempat Anda ingin menyimpan proyek.

```sh
git clone https://github.com/ahmadadptr001/SDN-3-WOLASI.git
cd SDN-3-WOLASI
npm ci
```

Buat `.env.local` di folder yang sama dengan `package.json`. Pilih salah satu perintah berikut sesuai terminal. Keduanya mempertahankan berkas yang sudah ada.

**PowerShell**

```powershell
if (-not (Test-Path -LiteralPath .env.local)) {
  Copy-Item -LiteralPath .env.example -Destination .env.local
}
```

**macOS, Linux, atau Git Bash**

```sh
test -e .env.local || cp .env.example .env.local
```

> [!TIP]
> Untuk melihat tampilan awal, langsung jalankan `npm run dev` dan buka [localhost:3000](http://localhost:3000). Situs memakai konten contoh. Ikuti langkah 2–4 untuk mengaktifkan layanan sekolah, dashboard, dan PPDB dengan proyek Supabase Anda sendiri.

## 2. Isi konfigurasi

Aplikasi **Next.js 16, React 19, dan TypeScript** berjalan di komputer pengembang. Basis data, autentikasi, dan penyimpanan berkas menggunakan **Supabase online**. Anda tidak perlu menjalankan Supabase lokal.

Buka atau buat proyek di [Supabase Dashboard](https://supabase.com/dashboard). Ambil **Project URL** dan **Publishable key** dari **Connect**, lalu **Secret key** dari **Settings → API Keys**. Pastikan ketiganya berasal dari proyek yang sama. Lihat [panduan kunci Supabase](https://supabase.com/docs/guides/getting-started/api-keys).

![Pasangkan Project URL dengan SUPABASE_BASE_URL, Publishable key dengan SUPABASE_API_KEY, dan Secret key dengan SUPABASE_SECRET_KEY](docs/panduan/konfigurasi.svg)

Buka `.env.local` di editor. Isi nilai di sebelah kanan tanda `=` pada tiga baris berikut.

```dotenv
SUPABASE_BASE_URL=
SUPABASE_API_KEY=
SUPABASE_SECRET_KEY=
```

| Variabel | Nilai yang diisi |
| --- | --- |
| `SUPABASE_BASE_URL` | **Project URL**, misalnya `https://nama-proyek.supabase.co`. Salin alamat dasar tanpa jalur `/rest/v1`. |
| `SUPABASE_API_KEY` | **Publishable key** untuk membaca konten terbit dan autentikasi. Proyek lama juga dapat menggunakan `anon`. |
| `SUPABASE_SECRET_KEY` | **Secret key** khusus server untuk dashboard, kontak, PPDB, dan pengelolaan berkas. Aplikasi juga mengenali kunci lama `service_role`. |

> [!CAUTION]
> Repositori ini publik. Simpan nilai asli hanya di `.env.local` atau pengaturan rahasia server. Biarkan nilai di [.env.example](.env.example) kosong. Jangan memakai awalan `NEXT_PUBLIC_` pada kunci server. Hindari mengunggah kredensial, data pendaftar, salinan database, atau tangkapan layar berisi data pribadi ke GitHub.

<details>
<summary><strong>Variabel tambahan untuk admin pertama, email, domain, dan rute</strong></summary>

Kosongkan baris yang belum diperlukan. Jalankan ulang server setelah mengubah konfigurasi.

| Variabel | Kapan dan apa yang diisi |
| --- | --- |
| `WOLASI_ADMIN_EMAIL` | Saat membuat admin pertama, isi email pengelola sekolah yang belum terdaftar di Supabase Auth. |
| `WOLASI_ADMIN_PASSWORD` | Saat membuat admin pertama, gunakan kata sandi unik. Disarankan minimal 12 karakter dengan batas 72 byte. |
| `SUPABASE_ACCESS_TOKEN` | Hanya untuk pengelolaan manual melalui Management API. Kosongkan bila mengikuti langkah SQL Editor di bawah. Aplikasi tidak memakai token ini. |
| `WOLASI_SITE_URL` | Sebelum build produksi, isi domain HTTPS tanpa jalur, misalnya `https://sekolah.example.org`. Digunakan untuk tautan pemulihan, peta situs, URL kanonis, dan gambar Open Graph. Jika kosong, aplikasi dapat memakai domain produksi Vercel. |
| `RESEND_API_KEY` | Kunci pengiriman [Resend](https://resend.com/api-keys) bila panitia ingin mengirim email pemulihan otomatis. |
| `PPDB_EMAIL_FROM` | Alamat email pengirim dari [domain terverifikasi](https://resend.com/docs/dashboard/domains/introduction). Isi bersama `RESEND_API_KEY`. |
| `VALHALLA_ROUTE_URL` | Alamat HTTPS layanan perutean sendiri hingga jalur `/route`. Jika kosong, aplikasi memakai server demo Valhalla. |

</details>

## 3. Siapkan Supabase

**Proyek sekolah yang sudah terpasang** dapat langsung [menjalankan pemeriksaan koneksi](#4-jalankan-situs). Gunakan proyek pengujian terpisah dan data rekaan untuk mencoba pengajuan atau mengubah jadwal PPDB.

**Proyek Supabase baru** memerlukan tiga langkah berikut. Pastikan proyek yang dipilih di Dashboard sama dengan `SUPABASE_BASE_URL`.

### A. Pasang tabel dan hak akses

![Urutan SQL Editor dari setup.sql, dashboard.sql, revisions.sql hingga ppdb.sql](docs/panduan/database.svg)

Buka **SQL Editor → New query**. Salin isi satu berkas, tekan **Run**, lalu tunggu hingga berhasil sebelum menjalankan berkas berikutnya.

| Urutan | Berkas | Yang disiapkan |
| --- | --- | --- |
| 1 | [setup.sql](supabase/setup.sql) | Profil sekolah, data awal, dan fungsi pembacaan konten publik. |
| 2 | [dashboard.sql](supabase/dashboard.sql) | Keanggotaan pengelola, konten, dan aktivitas. |
| 3 | [revisions.sql](supabase/revisions.sql) | Pemeriksaan versi agar dua penyunting tidak saling menimpa perubahan. |
| 4 | [ppdb.sql](supabase/ppdb.sql) | Periode, pendaftar, berkas privat, verifikasi, dan pemulihan PIN. |

Untuk memperbarui instalasi dashboard lama, jalankan kembali [dashboard.sql](supabase/dashboard.sql) agar pustaka memiliki kolom `edited_file`. Kolom ini menyimpan rujukan ke versi terbaru gambar. Tautan yang sudah digunakan di konten tetap berlaku.

### B. Siapkan penyimpanan privat

```sh
npm run db:storage
```

Pastikan terminal melaporkan `wolasi-media` dan `wolasi-ppdb` berstatus **privat**. Keduanya membatasi ukuran berkas hingga 4 MiB. Aplikasi menyajikan media terbit melalui `/media` dan memeriksa izin saat pengguna meminta dokumen pendaftar.

### C. Buat admin pertama

Isi `WOLASI_ADMIN_EMAIL` dan `WOLASI_ADMIN_PASSWORD` di `.env.local`, lalu jalankan sekali.

```sh
npm run db:admin
```

Jika admin aktif sudah ada, gunakan menu **Pengguna** untuk menambah akun. Setelah login berhasil dan kata sandi disimpan di pengelola sandi, kosongkan kembali kedua variabel di atas. Token pengelolaan sementara juga dapat dicabut setelah administrasi selesai.

## 4. Jalankan situs

![Periksa koneksi dengan npm run db:check, mulai dengan npm run dev, lalu buka localhost pada port 3000](docs/panduan/jalankan.svg)

```sh
npm run db:check
npm run dev
```

Perintah pertama memeriksa NPSN `40402013`, konten publik, dan pembatasan akses data privat. Setelah pemeriksaan berhasil, jalankan perintah kedua dan biarkan terminal terbuka. Jika tadi membuka pratinjau, hentikan dengan **Ctrl+C** sebelum memulai ulang server. Gunakan alamat yang dicetak Next.js bila port 3000 sedang dipakai.

| Tujuan | Tautan lokal |
| --- | --- |
| Halaman sekolah | [Beranda](http://localhost:3000) · [Karya](http://localhost:3000/karya) · [Galeri](http://localhost:3000/galeri) · [Petunjuk arah](http://localhost:3000/petunjuk-arah) |
| Layanan keluarga | [Informasi PPDB](http://localhost:3000/ppdb) · [Daftar online](http://localhost:3000/ppdb/daftar) · [Cek status](http://localhost:3000/ppdb/status) |
| Pengelola sekolah | [Masuk pengelola](http://localhost:3000/login) · [Dashboard](http://localhost:3000/dashboard) · [Penerimaan murid](http://localhost:3000/dashboard/ppdb) |

## Pratinjau tautan

Ketika tautan publik dibagikan di WhatsApp, Facebook, atau X, situs menyediakan judul, ringkasan, dan gambar JPEG berukuran 1200 × 630 piksel untuk halaman tersebut.

<img src="docs/pratinjau-tautan.jpg" alt="Pratinjau beranda SD Negeri 3 Wolasi dengan ilustrasi upacara bendera dan semboyan Belajar, Berkarya, Berprestasi" width="600">

- **Beranda** memakai gambar pertama di tayangan foto. Ubah urutannya di dashboard untuk mengganti gambar pratinjau.
- **Berita, Karya, dan Fasilitas** memakai judul dan gambar dari masing-masing konten yang diterbitkan. Halaman pengelola, status pendaftaran, dan pemulihan PIN tidak memiliki kartu publik.
- **Cek hasilnya** dengan membuka [kartu beranda](http://localhost:3000/og/beranda.jpg) atau [kartu PPDB](http://localhost:3000/og/ppdb.jpg) saat server lokal berjalan. Saat menerbitkan situs, pastikan `WOLASI_SITE_URL` atau `VERCEL_PROJECT_PRODUCTION_URL` mengarah ke domain yang dapat diakses publik.

## Bantuan untuk pengunjung

[Lihat demo pilihan cookie dan percakapan dengan Wola](docs/wola.mp4) · MP4, 16 detik

Tombol bergambar burung hantu **Wola** tersedia di kanan bawah setelah pengunjung memilih cookie. Di halaman Petunjuk Arah, pendaftaran, status, dan pemulihan PIN, buka chat lewat kaki halaman. Pilih topik atau ketik pertanyaan seperti *Kapan PPDB dibuka?* dan *Apa syarat jalur afirmasi?*

- Wola, asisten virtual sekolah, mencocokkan pertanyaan dengan daftar jawaban di peramban. Saat chat dibuka, `GET /api/bantuan` memuat informasi sekolah yang dipublikasikan dan ketentuan periode PPDB. Fitur ini tidak memerlukan kunci API tambahan.
- Pertanyaan tidak dikirim ke server. Riwayat hilang saat chat ditutup. Gunakan **Cek status** untuk data pengajuan keluarga. Untuk pertanyaan yang belum terjawab, tersedia tautan ke formulir sekolah.
- Buka **Pengaturan cookie** di kaki halaman untuk mengubah pilihan. **Terima semua** mengizinkan cookie `wolasi-galeri` untuk mengingat kategori yang Anda pilih di Galeri hingga 30 hari. **Tolak semua** dan **Lewati** menghapus cookie itu. Cookie sesi pengelola dan keluarga tetap berfungsi.
- Peramban menyimpan persetujuan atau penolakan selama 180 hari dalam penyimpanan lokal. **Lewati** berlaku selama tab terbuka. Galeri tetap bisa difilter jika peramban memblokir penyimpanan.

## Hak akses

Ada dua peran di dashboard. Wali memakai nomor pendaftaran dan PIN untuk membuka pengajuan miliknya. Pengunjung dapat membaca informasi yang diterbitkan tanpa membuat akun.

| Tindakan | Operator | Admin |
| --- | :---: | :---: |
| Mengatur beranda, sambutan, profil, guru, fasilitas, kontak, dan peta | Ya | Ya |
| Menerbitkan berita, galeri, dan karya serta menindaklanjuti pesan | Ya | Ya |
| Membuka periode PPDB, memeriksa berkas, memutuskan hasil, dan menangani pemulihan PIN | Ya | Ya |
| Mengelola akun dan menghapus pesan | — | Ya |
| Membuka kembali hasil seleksi dan menghapus arsip yang memenuhi syarat | — | Ya |

<details>
<summary><strong>Panduan singkat mengelola konten</strong></summary>

Masuk lewat **Masuk Pengelola** di kaki halaman. Gunakan [menu akun](docs/menu-akun.png) di kanan atas untuk mengubah profil, mengganti kata sandi, membuka situs, atau keluar.

- **[Beranda](http://localhost:3000/dashboard/beranda)** mengatur judul, urutan satu hingga enam foto, jeda 2–30 detik, dan pratinjau. Satu foto tetap diam. Pengaturan pengurangan gerak perangkat menghentikan pergantian otomatis.
- **[Isi halaman](http://localhost:3000/dashboard/halaman)** mengatur foto pembuka dan pengantar tiap menu. [Bandingkan tampilan sampul](docs/sampul-halaman.jpg) untuk memilih foto yang sesuai. Profil memakai panorama lebar. Galeri menyandingkan sampul dengan hingga tiga foto yang sudah terbit. Berita otomatis menautkan publikasi terbaru.
- **[Sambutan](http://localhost:3000/dashboard/sambutan)** mengatur nama, foto, naskah, dan visibilitas sambutan kepala sekolah.
- **[Fasilitas](http://localhost:3000/dashboard/fasilitas)** menerima foto dari perangkat atau pustaka. Seret foto ke formulir atau pilih **Edit gambar** pada foto yang sudah ada. Di [editor foto fasilitas](docs/editor-fasilitas.png), rasio **Kartu** mengikuti tampilan daftar fasilitas. Geser, perbesar, atau putar gambar, lalu tekan **Gunakan gambar** dan **Simpan perubahan**. Hasil potongan disimpan terpisah agar gambar sumber tetap bisa digunakan di tempat lain.
- **[Guru dan staf](http://localhost:3000/dashboard/guru)** menerima satu foto JPG, PNG, atau WebP hingga 4 MB. Seret foto ke formulir, pilih dari perangkat, atau tekan **Edit foto** pada foto yang sudah ada. Geser, perbesar atau putar foto di bingkai persegi. Tekan **Gunakan foto** lalu **Simpan perubahan**. Potongan profil disimpan terpisah dari media sumber.
- **[Galeri dan media](http://localhost:3000/dashboard/galeri)** mengelola unggahan, teks alternatif, kategori, dan urutan gambar. Buka item lalu tekan **Edit gambar** untuk memotongnya. Pilihan rasio mencakup ukuran asli, 1:1, 4:5, 4:3, dan 16:9. Setelah disimpan, gambar berubah di semua halaman yang memakainya. **Edit dari gambar awal** membuka kembali sumber pertama. Lihat [daftar ilustrasi contoh dan prompt](docs/ilustrasi-galeri.md).
- **[Karya](http://localhost:3000/dashboard/karya)** memuat karya murid atau guru beserta deskripsi, tautan, atau dokumen.
- **[Kotak pesan](http://localhost:3000/dashboard/pesan)** dapat dibuka dari ikon amplop di sebelah menu akun atau dari sidebar. Titik merah pada amplop menandakan ada pesan yang belum ditangani. Arahkan wali ke formulir resmi saat perlu mengunggah berkas pribadi.

</details>

## Penerimaan kelas I

![Wali mengisi formulir dan mengirim berkas. Panitia memverifikasi dan dapat meminta perbaikan. Wali memeriksa hasil, lalu daftar ulang jika diterima.](docs/panduan/penerimaan.svg)

1. **Panitia membuka periode.** Di [Penerimaan murid](http://localhost:3000/dashboard/ppdb), atur jadwal WITA, kuota, jalur, persyaratan, pengumuman, dan daftar ulang. Aktifkan setelah ketentuan sekolah dikonfirmasi. Hanya satu periode dapat aktif. Tahun ajaran, jalur, dan syarat berkas terkunci setelah ada pengajuan.
2. **Wali mengisi formulir.** Lengkapi identitas anak, kontak wali, dan persetujuan. Buat PIN pribadi **tepat 8 angka**. Simpan nomor pendaftaran dan PIN secara terpisah. Draf bisa dilanjutkan lewat **Cek status**. Sesi berlaku 20 menit.
3. **Wali mengirim berkas.** Siapkan bukti kelahiran, kartu keluarga, dan dokumen sesuai jalur. Unggah JPG, PNG, WebP, atau PDF statis hingga 20 halaman. Batas tiap berkas 4 MiB. Tekan **Kirim pendaftaran** dan cetak bukti.
4. **Panitia memeriksa dokumen.** Bila ada catatan, wali dapat mengganti dan mengirim ulang berkas sebelum batas perbaikan. Panitia menetapkan hasil diterima, cadangan, atau tidak diterima. Sistem memeriksa kuota dan mengikuti tanggal pengumuman bila diisi.
5. **Wali memeriksa hasil.** Jika diterima, ikuti petunjuk daftar ulang. Panitia mengonfirmasi setelah memeriksa dokumen asli.

**Menghapus periode yang salah dibuat** dapat dilakukan admin dan operator dari daftar periode atau **Atur periode**. Pilih **Hapus periode**, periksa tahun ajaran dan nama periode, lalu konfirmasi. Periode aktif yang dihapus langsung berhenti menerima pendaftaran. Jika ada data pendaftar, termasuk draf atau arsip, gunakan **Nonaktifkan** untuk menghentikan pendaftaran baru tanpa menghapus data keluarga.

<details>
<summary><strong>Lupa PIN atau kehilangan nomor pendaftaran</strong></summary>

1. Buka **Lupa PIN?** dari halaman status atau pengumpulan berkas. [Periksa nomor](docs/cek-nomor.png) terlebih dahulu. Setelah nomor ditemukan, [isi email wali](docs/nomor-terverifikasi.png) dalam lima menit. Jika kehilangan nomor, hubungi sekolah untuk memverifikasi identitas.
2. Admin atau operator membuka [Pemulihan PIN](http://localhost:3000/dashboard/ppdb#pemulihan-pin) di menu **Penerimaan murid** dan memeriksa identitas melalui kontak terdaftar. Untuk pendaftaran lama tanpa email, gunakan **Tambahkan email wali** sesudah verifikasi.
3. Permintaan yang menunggu berakhir setelah 48 jam. Panitia dapat menyetujui, menolak, mencabut, atau mengirim ulang. Tautan baru menggantikan tautan sebelumnya.
4. Kirim tautan ke email terdaftar. Tautan hanya dapat digunakan sekali dalam 30 menit sejak persetujuan. Setelah PIN baru dibuat, seluruh sesi lama berakhir. Petugas tidak perlu meminta PIN wali.

Gunakan domain publik HTTPS dan nonaktifkan pelacakan klik email pemulihan. Saat pengiriman otomatis belum tersedia atau gagal, panitia menerima draf privat untuk dikirim melalui aplikasi email. Periksa penerima sebelum mengirim. Tautan `localhost` hanya dapat dipakai pada perangkat yang menjalankan situs.

</details>

## Pemeriksaan

| Perintah | Hasil yang diperiksa |
| --- | --- |
| `npm run lint` | Aturan ESLint. |
| `npm run typecheck` | Tipe TypeScript dan rute Next.js. |
| `npm test` | Konsistensi konten, aset, dan alur SQL di memori tanpa mengubah database sekolah. |
| `npm run db:check` | Koneksi baca ke Supabase dan pembatasan akses tabel privat. |
| `npm run build` | Build produksi dan pembuatan halaman statis. |
| `npm run test:e2e` | Sesudah build, Playwright menjalankan aplikasi sementara pada port 3214 dan memeriksa tampilan, aksesibilitas, serta interaksi di Chrome. |
| `npm run test:e2e -- tests/open-graph.spec.ts` | Periksa metadata Open Graph dan X, URL kanonis, gambar pada peta situs, serta pengecualian halaman privat. |
| `npm start` | Menjalankan hasil build produksi. Hentikan `npm run dev` terlebih dahulu bila menggunakan port yang sama. |

<details>
<summary><strong>Jika situs atau layanan belum berjalan</strong></summary>

| Gejala | Yang perlu diperiksa |
| --- | --- |
| Beranda muncul, tetapi koneksi gagal | Konten umum dapat memakai [salinan awal](src/data/content.json). Periksa nama dan lokasi `.env.local`, kesesuaian proyek pada URL dan kedua kunci, lalu jalankan `npm run db:check`. |
| Tidak dapat membuka dashboard | Periksa `SUPABASE_SECRET_KEY`, akun Supabase Auth, serta keanggotaan aktif di `wolasi_members`. Untuk proyek baru, pastikan langkah pembuatan admin selesai. |
| Formulir pendaftaran tertutup | Periksa koneksi, jadwal WITA, periode aktif, dan status pendaftaran. Jika jadwal tidak dapat dimuat, sistem menutup formulir baru. |
| Email belum terkirim | Periksa domain HTTPS, alamat pengirim, kunci Resend, dan draf di dashboard. |
| Peta tidak mendapatkan lokasi | Izinkan akses lokasi di peramban atau pilih titik awal di peta. Gunakan [HTTPS untuk geolokasi](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation) di luar perangkat pengembangan. |
| Playwright tidak menemukan Chrome | Pasang Chromium dengan `npx playwright install chromium` dan setel `PLAYWRIGHT_CHANNEL` ke `chromium`. Gunakan `PLAYWRIGHT_BASE_URL` bila ingin menguji server yang sudah berjalan. |

</details>

<details>
<summary><strong>Pemeliharaan database dan layanan peta</strong></summary>

- Fungsi `wolasi_site()` menyajikan konten publik. Aplikasi memperbarui cache setelah penyimpanan dan secara berkala setiap tiga menit. Data privat PPDB dibaca di server saat dibutuhkan.
- Untuk proyek yang sudah memasang skema awal PPDB, tinjau perubahan [ppdb.sql](supabase/ppdb.sql) sebelum menjalankan kembali skrip tersebut. `npm run db:prepare` memperbarui data awal di skrip SQL dari berkas JSON lokal.
- Sekolah menentukan masa simpan arsip. `npm run db:cleanup` memeriksa jumlah berkas dalam antrean. Setelah meninjau antrean, `npm run db:cleanup -- --apply` memproses penghapusan objek yang sudah terlepas dari pengajuan.
- Halaman peta meminta lokasi saat dibuka. Peramban dapat mengingat izin. [Valhalla](https://valhalla.github.io/valhalla/api/route/api-reference/) menghitung estimasi perjalanan dengan mobil, motor, atau berjalan kaki. Garis putus-putus menuju [titik sekolah](https://www.google.com/maps?q=-4.1743,122.512) menandai bagian di luar estimasi.
- Pertahankan atribusi peta dan sesuaikan kapasitas layanan dengan jumlah pengunjung. Periksa [kebijakan petak OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) dan [ketentuan server demo Valhalla](https://github.com/valhalla/valhalla#demo-server).

</details>

## Sebelum situs diterbitkan

- [ ] Ganti materi contoh dan potret kepala sekolah dengan konten yang disetujui. Periksa izin publikasi foto dan karya siswa.
- [ ] Konfirmasi alamat, titik gerbang, kontak resmi, dan penanggung jawab pesan.
- [ ] Siapkan domain HTTPS dan variabel server di hosting. Pisahkan token administrasi dan kredensial admin pertama dari konfigurasi produksi.
- [ ] Uji akses admin dan operator serta alur pemulihan PIN menggunakan data simulasi.
- [ ] Verifikasi jadwal, kuota, dan persyaratan sebelum panitia membuka penerimaan.

---

[Dokumen produk](prd.md) · [Riset sekolah](docs/riset.md) · [Asal aset](docs/aset.md) · [Lisensi komponen React Bits](src/components/react-bits/LICENSE.md)

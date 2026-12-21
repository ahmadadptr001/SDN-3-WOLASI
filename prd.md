# PRD situs SD Negeri 3 Wolasi

Versi 5 · Rencana 19 Desember 2026 · Revisi antarmuka 20 Desember 2026 · Bahasa Indonesia · Zona waktu WITA

## 1. Rencana dan hasil yang dituju

Satu situs publik untuk orang tua, calon murid, warga sekolah, dan masyarakat Desa Aoma. Pengunjung dapat mengecek identitas sekolah, melihat suasana belajar, mencari kabar, menghubungi sekolah, serta mendaftar, melengkapi berkas dan memantau hasil penerimaan murid dari ponsel.

1. Identifikasi sekolah lewat NPSN, periksa data primer, riwayat, fasilitas, berita lokal, dan ketentuan penerimaan. Catat asal, periode, tingkat kepastian, dan informasi yang masih perlu dikonfirmasi.
2. Petakan gambar acuan menjadi rute, komponen, interaksi, kebutuhan konten, dan kriteria penerimaan di dokumen ini. Siapkan aset yang dapat digunakan serta tandai ilustrasi.
3. Bangun Next.js App Router dengan TypeScript, tata letak responsif, navigasi bersama, komponen aksesibel, dan konten berbahasa Indonesia.
4. Siapkan Supabase Postgres, migrasi, data awal, kebijakan akses per baris, dan integrasi sisi server. Uji baca konten dan simpan pertanyaan. Sediakan salinan konten untuk pratinjau tanpa kredensial.
5. Lengkapi semua tujuan tautan, halaman detail, pencarian, galeri, dan alur kontak. Periksa hasil desktop dan ponsel, navigasi keyboard, tautan, penanganan kegagalan, serta build produksi.
6. Sertakan panduan menjalankan aplikasi dan memutakhirkan data. Penerbitan publik serta aktivasi pendaftaran resmi memerlukan keputusan pengelola sekolah.

## 2. Pemetaan desain beranda

[Acuan visual](docs/acuan.png) berasal dari gambar yang diberikan pemilik proyek. Gunakan hierarki acuan, warna merah, teks biru tinta, dan latar putih. Perbanyak ruang antarbagian, pakai Inter Variable yang dimuat lokal dan ikon yang konsisten. Hindari tema gelap dan efek kaca. Teks dan angka contoh diganti sesuai hasil verifikasi.

| Bagian | Isi dan interaksi |
| --- | --- |
| Kepala halaman | Identitas pendidikan, nama dan slogan desain, Beranda, Profil dengan submenu, Fasilitas, Guru, Galeri, Karya, Berita, Kontak, pencarian, dan tombol merah PPDB. Di ponsel, pencarian berada di dalam menu geser dari kanan dengan animasi tepi elastis. Menu mendukung Escape, fokus keyboard dan gestur tutup. |
| Pembuka | Sambutan tanpa garis dekoratif. Judul dua baris dengan Wolasi berwarna merah, gambar murid dan bendera, satu tombol Jelajahi Sekolah, satu sampai enam foto pilihan pengelola dengan jeda 2–30 detik, awalnya empat foto setiap enam detik, tanpa tombol karusel. Judul dan tujuan tombol utama tetap. Stempel putih di kanan bawah sedikit miring, dengan huruf B merah, label Akreditasi dan tahun penetapan. |
| Pintasan | Lima ikon merah menuju profil, fasilitas, guru, galeri, serta berita dan pengumuman. Teks dan ikon dapat diklik, ada pemisah halus. |
| Sambutan kepala sekolah | Surat singkat sebelum bagian Tentang Sekolah, disertai kartu foto, nama, jabatan, serta kontrol untuk membaca seluruh pesan. Penanda contoh tersedia di editor. Jika sakelar terbit dimatikan, data sambutan tidak dikirim ke publik. |
| Profil singkat | Narasi dan tiga angka sekolah di kiri, periode data, tautan profil serta ilustrasi panorama sekolah di kanan. Tidak ada tombol atau pemutar video. |
| Fasilitas | Judul serta tautan menuju daftar fasilitas, galeri akordeon berlabel untuk membuka foto lalu rincian fasilitas. Hindari klaim inventaris yang belum terverifikasi. |
| Kabar dan penerimaan | Gambar dan tanggal berita, judul, cuplikan, tautan detail dan arsip. Banner bergambar murid menuju informasi SPMB dengan istilah PPDB yang dikenal pengguna. |
| Kaki halaman | Identitas, alamat, surel, tautan pendidikan dan peta, hak cipta, kebijakan privasi dan syarat penggunaan. Akun media sosial hanya muncul setelah diverifikasi. |

### Gerak dan pemuatan

- Saat perpindahan halaman perlu waktu, tampilkan satu indikator buku di tengah layar, di atas header, sidebar, dan konten. Pertahankan posisinya hingga halaman siap ditampilkan. Lewati animasi bila pengguna mengaktifkan pengurangan gerak. Halaman yang sudah siap langsung tampil.
- Ikon kompas menandai aksi Jelajahi Sekolah. Ikon formulir menandai PPDB. Chevron dipakai untuk arah dan navigasi, sedangkan tautan eksternal memakai ikon buka jendela.
- Stempel muncul perlahan satu kali. [Magnet dari React Bits](https://reactbits.dev/animations/magnet) menggerakkannya saat penunjuk mendekat. Gambar berhenti berganti saat layar berada di bagian lain, tab disembunyikan, fokus ada di dalam pembuka atau preferensi pengurangan gerak aktif. Geser sentuh tetap berfungsi. Bagian yang baru masuk layar memakai animasi singkat dengan pola [Fade Content](https://reactbits.dev/animations/fade-content).
- Versi mandiri [Celebration Cursor](https://pro.reactbits.dev/docs/components/celebration-cursor) menggunakan Canvas 2D. Konfeti mengikuti mouse dan tersebar saat diklik. Batasi jumlah partikel, hentikan penggambaran saat kosong, pertahankan kursor bawaan, dan abaikan formulir. Tidak ada efek kursor untuk sentuhan, warna paksa, atau preferensi pengurangan gerak.
- Tampilkan teks dan tombol segera. Prioritaskan gambar pembuka dan font lokal. Siapkan gambar lain setelah gambar pertama selesai. Jika pemuatan lambat, tampilkan indikator tipis yang tidak menghalangi interaksi. Simpan konten publik dalam cache dengan interval validasi ulang tiga menit. Pesan pengguna dikecualikan dari cache.

## 3. Peta halaman dan tugas pengunjung

| Rute | Hasil yang dapat dicapai |
| --- | --- |
| `/` | Mengenal sekolah dan mengakses semua bagian utama dalam satu klik. |
| `/profil` | Membaca identitas, lokasi, angka sekolah, dan sumber data. |
| `/profil/sejarah` | Menelusuri nama terdahulu, tahun berdiri, dan perubahan nama beserta dasar dokumennya. |
| `/profil/akreditasi` | Memeriksa peringkat dan rujukan resmi tanpa klaim penghargaan rekaan. |
| `/fasilitas`, `/fasilitas/[slug]` | Memilih sarana dan melihat rincian, fungsi, ilustrasi serta sumber. |
| `/guru` | Mengenal tim dan peran pendidik, data agregat beserta periode, serta cara menghubungi sekolah. |
| `/galeri` | Melihat tata letak masonry tiga kolom di desktop dan dua di ponsel, menyaring gambar per kategori, memperbesar, berpindah gambar dengan geser sentuh atau tombol panah, dan menutup tampilan dengan Escape. |
| `/karya`, `/karya/[slug]` | Menemukan karya, menyaring kategori, melihat media, membuka keterangan, dan mengakses lampiran yang telah diterbitkan. |
| `/berita`, `/berita/[slug]` | Mencari dan menyaring kabar, pengumuman, dan arsip. Baca artikel lengkap dengan tanggal dan rujukan. |
| `/kontak` | Mendapatkan alamat, membuka petunjuk arah, menyalin alamat surel, dan mengirim pertanyaan melalui saluran yang tersedia. |
| `/petunjuk-arah` | Halaman khusus tanpa header situs, dengan tautan kembali ke Kontak. Setiap kali halaman dibuka, minta lokasi perangkat dan otomatis gambar rute bila diizinkan. Pengguna yang menolak bisa memilih titik awal di peta. Popup pada garis hanya berisi waktu dan jarak. Panel memuat pilihan mobil, motor, jalan kaki, alamat dan Google Maps. |
| `/ppdb` | Memahami SPMB kelas I, memilih jalur, melihat jadwal, daya tampung, mekanisme, syarat, tanya jawab, tombol Daftar online dan Cek status. |
| `/ppdb/daftar` | Halaman khusus tanpa header situs di seluruh tahap pendaftaran, dengan tautan kembali ke informasi PPDB. Memilih jalur, mengisi identitas dan kontak wali, membuat PIN, menyimpan draf, mengunggah berkas dan mengirim pengajuan. |
| `/ppdb/status` | Masuk dengan nomor dan PIN, memeriksa berkas, mengirim ulang, mencetak bukti, atau memulai pemulihan PIN. |
| `/ppdb/pulihkan` | Mengganti PIN melalui tautan sekali pakai sesudah konfirmasi petugas. |
| `/cari` | Menemukan halaman, fasilitas, dan kabar dengan kata kunci. Hasil kosong memberikan arah lanjutan. |
| `/kebijakan-privasi`, `/syarat-ketentuan` | Mengecek penggunaan data, batasan informasi, dan saluran koreksi. |
| Halaman tidak ditemukan | Tampilkan kembali ke beranda dan pencarian. Slug tidak dikenal mengembalikan 404. |

### Tampilan pembuka halaman publik

Gunakan [contoh sampul halaman](docs/sampul-halaman.jpg) sebagai acuan. Pertahankan navigasi, jenis huruf, dan aksen merah sekolah. Pilihan tata letak mengikuti halaman sehingga pergantian foto dari dashboard tidak mengubah desain.

| Halaman | Tampilan dan interaksi |
| --- | --- |
| Profil, Sejarah, Akreditasi | Profil menampilkan panorama sekolah. Sejarah memakai bingkai foto arsip. Akreditasi memperlihatkan peringkat dan tahun dari data sekolah. |
| Fasilitas | Sajikan jumlah ruang kelas dan luas lahan. Tampilan detail mengikuti rasio kartu 1,65:1 pada editor foto fasilitas. |
| Guru | Tautkan ke direktori jika ada profil yang diterbitkan. Jika belum ada, arahkan ke penjelasan peran tim. |
| Galeri, Karya | Susun album dari sampul dan maksimal tiga gambar berbeda yang telah terbit. Karya memakai ilustrasi tepi kertas. Pertahankan filter dan pencarian koleksi. |
| Berita | Tautkan tanggal dan judul publikasi terbaru. Sembunyikan baris ini saat daftar kosong. |
| Kontak | Sediakan pintasan ke formulir dan Petunjuk Arah. Ilustrasi di sampul bersifat dekoratif. Hanya halaman Petunjuk Arah yang meminta lokasi perangkat. |
| PPDB | Tampilkan Daftar online dan Cek status berdekatan. Jadwal, kuota, dan status penerimaan tetap mengikuti data periode. |

### Pilihan cookie dan bantuan pengunjung

- Tampilkan pilihan cookie selebar layar di bagian bawah. Selama banner terbuka, sembunyikan tombol chat. Beri akses kembali melalui **Pengaturan cookie** di kaki halaman. Sediakan tautan ke `/kebijakan-privasi#cookie`.
- **Terima semua** mengizinkan penyimpanan kategori Galeri terakhir dengan cookie khusus `/galeri` hingga 30 hari. **Tolak semua** menghapus cookie opsional. Ingat kedua pilihan selama 180 hari. **Lewati** menghapus cookie opsional dan mengingat pilihan hanya untuk tab aktif. Pertahankan akses sesi pengelola dan PPDB pada semua pilihan.
- Tampilkan tombol bergambar Wola setelah pengunjung membuat pilihan. Saat disorot atau difokuskan, tombol tetap berupa ikon tanpa balon teks. Buka chat hanya ketika pengunjung menekan tombol. Di peta dan formulir keluarga, letakkan kedua kontrol di kaki halaman. Login pengelola dan dashboard tetap terpisah.
- Sediakan pilihan cepat serta masukan teks. Tampilkan pesan pengunjung lebih dulu, indikator mengetik, lalu jawaban singkat dengan tautan ke halaman terkait. Hormati pengaturan pengurangan gerak. Batalkan balasan saat chat dihapus atau ditutup.
- Gunakan data sekolah yang dipublikasikan dan jadwal PPDB yang aktif. Cocokkan pertanyaan di peramban. Jangan mengirim teks percakapan atau menyimpan riwayat setelah chat ditutup. Arahkan pengajuan pribadi ke **Cek status** dan pertanyaan lain yang belum terjawab ke kontak sekolah.

### Pratinjau tautan publik

- Sediakan judul, ringkasan, URL kanonis, serta gambar Open Graph dan kartu besar X untuk setiap halaman dalam peta situs. Pastikan perayap media sosial dapat membacanya di bagian `<head>` tanpa menjalankan JavaScript.
- Gunakan gambar JPEG 1200 × 630 piksel dengan identitas sekolah dan teks alternatif. Beranda memakai gambar pertama di tayangan foto. Detail berita, karya, dan fasilitas memakai sampul konten yang diterbitkan. Batasi judul pada gambar hingga empat baris agar keterangan tetap terbaca.
- Saat identitas sekolah atau isi kartu berubah, perbarui versi URL gambar. Jangan menyertakan parameter pencarian, koordinat pengunjung, atau data pendaftar. Tolak permintaan gambar untuk halaman privat dan konten yang belum terbit.

## 4. Dasar informasi

- [Referensi satuan pendidikan](https://referensi.data.kemendikdasmen.go.id/satpen/detail/40402013) mengidentifikasi **SD Negeri 3 Wolasi**, NPSN **40402013**, sekolah dasar negeri di bawah pemerintah daerah, Jl. Poros Kendari–Punggaluku, RT 3/RW 3, Desa Aoma, Kec. Wolasi, Kab. Konawe Selatan, Sulawesi Tenggara 93878. Akreditasi B, lahan 7.456 m², listrik PLN, surel sdn3wolasikonsel@gmail.com, dan titik referensi −4.1743, 122.5120.
- [Perbup Konawe Selatan No. 10 Tahun 2012](https://file.data.kemendikdasmen.go.id/sk/72644-736482-245476-95880528-804001235.pdf#page=9) mencatat nama SDN 2 Aoma, 1977, menjadi SDN 3 Wolasi. Kolom tanggal operasional 1910 di referensi satuan tidak dipakai sebagai tahun berdiri.
- [Profil Sekolah Kita](https://sekolah.data.kemendikdasmen.go.id/profil-sekolah/C05778C9-30F5-E011-B70B-D1C895BCBBED) menjadi rujukan utama semester gasal 2026/2027. Ada 146 murid, 9 guru, 5 tenaga kependidikan, 7 rombongan belajar, 6 ruang kelas, 1 perpustakaan dan 1 laboratorium komputer. [Rekap peserta didik Kecamatan Wolasi](https://referensi.data.kemendikdasmen.go.id/residu/pesertadidik/wilayah/200518/3) menampilkan 143 pada cuplikan 13 Oktober 2026. Periode dan dasar pemilihan dijelaskan di catatan riset.
- [Kilas Sultra, 6 September 2026](https://kilassultra.com/tingkatkan-mutu-pendidikan-enam-sekolah-gelar-bimtek-literasi-numerasi/) melaporkan kegiatan lintas sekolah di SMAN 8 Konawe Selatan. Pisahkan isi rancangan pembagian materi dan kegiatan yang terlaksana.
- Rincian penelitian dan daftar informasi yang perlu dikonfirmasi disimpan di [catatan riset](docs/riset.md). Asal ilustrasi dijelaskan di galeri dan ketentuan penggunaan. Slogan dari contoh desain merupakan salinan editorial sementara.

## 5. Arsitektur dan pengelolaan

- Gunakan Next.js dengan komponen server untuk konten, komponen klien untuk interaksi, metadata per halaman, sitemap, dan robots. Gunakan font dan media lokal yang dioptimalkan.
- Gunakan **Supabase online**. Pembacaan memakai `SUPABASE_BASE_URL` (Project URL HTTPS) dan `SUPABASE_API_KEY` (publishable atau anon). Sesuai instruksi lanjutan, `SUPABASE_SECRET_KEY` hanya dipakai pada server untuk kotak masuk serta operasi pengelolaan yang telah diotorisasi. Gunakan urutan migrasi SQL dalam README untuk proyek cloud. Akses pengelolaan sementara untuk memasang skema terpisah dari konfigurasi runtime.
- Relasi `wolasi_school.npsn` ke data per kelas, riwayat akreditasi, tim, galeri, fasilitas, berita, dan kotak masuk. Gambar berita dan fasilitas serta foto anggota tim merujuk `wolasi_gallery.image`. Data kelas dan akreditasi per periode dapat diperbarui terpisah.
- Supabase Postgres menyimpan profil, fasilitas, media, publikasi dan pertanyaan. Isi awal berasal dari berkas JSON yang juga bisa dibaca pengembang tanpa jaringan. Otoritas pembaruan ada pada Supabase saat tersambung. Konten draf disembunyikan dari publik. Pengelola mengubah data dan memproses pesan di dashboard sekolah yang terhubung ke Supabase online.
- Pembaca anonim hanya mendapat data terbit. Pesan masuk melalui server dengan validasi, persetujuan, dan pembatasan pengiriman. Rahasia server tidak masuk ke bundel peramban. Tanpa konfigurasi, gunakan penyusunan surel yang transparan tanpa tanda kirim palsu.
- Formulir kontak tidak menerima berkas pendaftaran. Gunakan layanan PPDB khusus untuk data anak dengan izin orang tua atau wali. Jangan meminta NIK, NISN, nomor KK atau data kesehatan dalam kolom teks.

## 6. Kriteria penerimaan

- Semua navigasi, pintasan, tombol, kontrol galeri, filter, pencarian, tautan kebijakan dan formulir punya tujuan dan hasil yang jelas.
- Tidak ada luapan horizontal halaman pada 320, 360, 768, 1280 dan 1440 piksel. Ada fokus keyboard terlihat, label untuk kontrol ikon, teks alternatif, modal yang bisa ditutup, dan dukungan pengurangan gerak.
- Tidak mengisi kekosongan data dengan angka, nama guru, kontak, jadwal, atau prestasi contoh. Bedakan panduan nasional dengan pengumuman setempat.
- Uji alur data yang tersambung dan terputus, akses anonim, validasi serta pengiriman pesan. Pastikan lint, uji aplikasi, dan build produksi berhasil.


## 7. Dashboard pengelola dan Karya

### Tahapan pengerjaan

1. Pisahkan tata letak situs publik dan pengelola. Pakai Supabase Auth, verifikasi identitas di server, lalu cek keanggotaan dan status akses pada setiap halaman dan operasi.
2. Tambah data pengelola, isi halaman dan karya. Pertahankan data lama, fungsi publik, hak baca pengunjung, dan kebijakan keamanan. Gunakan Storage Supabase online untuk media.
3. Hubungkan editor sekolah, statistik, akreditasi, beranda, sambutan dan potret, tim, fasilitas, berita, media, karya, penerimaan, kontak, halaman informasi, dan kotak pesan. Tampilkan hasil simpan, status terbit, dan pesan kesalahan yang dapat ditindaklanjuti.
4. Tampilkan karya terbit di navigasi, indeks pencarian, daftar karya, detail, dan sitemap. Tandai materi contoh dengan jelas. Hindari data pribadi anak. Sediakan tautan sumber atau dokumen jika tersedia.
5. Uji akses tanpa akun, hak tiap peran, penonaktifan akun, penyimpanan perubahan, penggantian media, publikasi, penghapusan data uji, kesegaran tampilan publik dan ukuran layar yang berbeda.

### Akses dan tugas

- `/login` menerima akun sekolah yang telah diberi akses. Tidak tersedia pendaftaran mandiri. Rahasia layanan dan kata sandi tidak boleh masuk ke berkas publik, log atau respons data.
- `/dashboard` menampilkan ringkasan, tautan cepat, konten dan pesan yang memerlukan perhatian. Tata letak memakai navigasi samping yang dapat ditutup pada ponsel, tema terang, label yang jelas dan konfirmasi tindakan destruktif.
- Admin mengelola akun dan seluruh konten. Operator mengelola seluruh konten. Keduanya dapat mengelola PPDB dan menanggapi pesan. Pengaturan akses akun dipisahkan dari pekerjaan editorial. Pemeriksaan izin dilakukan ketika halaman dibuka dan sebelum setiap perubahan data.
- Editor harus mendukung daftar, pencarian, buat, ubah, hapus, dan penayangan sesuai jenis data. Penerbitan konten membersihkan cache publik. Data privat tidak boleh ikut terbaca melalui fungsi konten publik.
- Nama, foto kepala sekolah, teks sambutan, daftar dan deskripsi fasilitas, konten Karya, foto, serta informasi lain dapat diperbarui tanpa membuka kode atau SQL Editor.
- NPSN mengikat relasi sekolah, sehingga tidak menjadi isian bebas. Nama akun dan kata sandi asli tidak dicantumkan dalam dokumen.

### Pengaturan tambahan

- Ringkasan memakai ikon tren naik, turun, atau tetap berdasarkan penambahan dan penghapusan dalam tujuh hari kalender WITA. Masuk Pengelola tersedia di kaki halaman publik.
- Editor Beranda menyediakan pilihan foto dari pustaka dan unggahan, pengurutan, penggantian, penghapusan, pengaturan jeda dan pratinjau. Satu foto tetap diam. Pergantian berhenti saat tidak terlihat, saat fokus keyboard berada di dalam pembuka atau ketika pengguna mengurangi gerak.
- Guru dan staf dapat diberi foto melalui seret-lepas, pemilih berkas atau pustaka. Editor foto menampilkan bingkai persegi seperti direktori publik, mendukung geser, zoom, putar, atur ulang, dan batal. Simpan potongan sebagai media khusus profil agar sumber yang dipakai halaman lain tetap utuh.
- Formulir tambah dan edit fasilitas menyediakan seret-lepas, pemilih berkas, pustaka, serta tombol Edit gambar. Rasio awal Kartu mengikuti bingkai 1,65:1 pada daftar fasilitas. Sediakan juga semua pilihan rasio galeri. Simpan potongan sebagai salinan khusus fasilitas saat pengguna menekan Simpan perubahan.
- Galeri dan media mendukung pengeditan gambar lama, penggantian berkas dan pemilihan rasio asli, 1:1, 4:5, 4:3, atau 16:9. Terapkan versi baru pada semua halaman yang merujuk media itu setelah disimpan. Sediakan gambar awal sebagai sumber untuk mengedit ulang. Pisahkan ilustrasi galeri dari sampul dan media konten lainnya.
- Rute memakai titik pilihan sekolah [−4.1743, 122.512](https://www.google.com/maps?q=-4.1743,122.512). Bagian yang tidak terhubung ke jaringan jalan diberi garis putus-putus dan dikecualikan dari perhitungan. Aplikasi tidak menyimpan lokasi. Bersihkan rute saat pengguna membatalkan atau meninggalkan halaman.

## 8. Penerimaan murid kelas I secara online

### Rencana pengerjaan

1. Siapkan periode, jalur, daya tampung, persyaratan dokumen, pengajuan keluarga, riwayat verifikasi, dan penyimpanan privat di Supabase online. Awali tanpa periode terbuka.
2. Sediakan panduan tahap demi tahap di halaman publik, formulir orang tua, bukti pendaftaran, cek status dan perbaikan.
3. Hubungkan dashboard dengan antrean, verifikasi per berkas, catatan pengembalian, hasil seleksi dan konfirmasi daftar ulang.
4. Uji siklus lengkap menggunakan materi sintetis. Uji akses tanpa izin, dua petugas bekerja bersamaan, kuota terakhir, kesalahan PIN, dokumen salah jenis, pembukaan dan penutupan sesuai WITA. Pengujian tidak boleh membuka periode sekolah untuk data nyata.

### Mekanisme keluarga

- Di `/ppdb` tampilkan jadwal yang telah diaktifkan dan jalur yang ditetapkan sekolah. Jika tidak ada periode, tampilkan panduan dan status belum dibuka. Cek status tetap tersedia untuk pengajuan sebelumnya.
- Di `/ppdb/daftar`, orang tua memilih jalur, mengisi identitas dasar murid dan kontak wali, membuat PIN pribadi tepat 8 angka, meninjau data dan menyetujui pemrosesan. Nomor pendaftaran acak diberikan saat menyimpan draf. Nomor dan PIN menjadi akses privat tanpa peran dashboard tambahan.
- Unggah satu per satu akta kelahiran atau surat kenal lahir, kartu keluarga, serta dokumen pendukung sesuai jalur. Sediakan pilihan PDF atau foto JPG, PNG, WebP sampai 4 MB per berkas. Pertahankan unggahan yang berhasil saat koneksi terputus. Bedakan draf dari pengajuan yang telah dikirim. Berikan bukti cetak setelah pengiriman.
- Di `/ppdb/status`, masukkan nomor dan PIN. Tampilkan status tiap berkas, arahan perbaikan dan riwayat yang boleh dibaca keluarga. Izinkan pengiriman ulang sesuai batas waktu. Hindari publikasi identitas anak. Sediakan cara keluar dari perangkat bersama dan bantuan saat PIN hilang.
- Hasil seleksi ditentukan sekolah. Petugas mencatat peserta diterima, cadangan atau tidak diterima. Daftar ulang dikonfirmasi petugas sesudah pemeriksaan dokumen asli. Rujukan nasional ada di [Permendikdasmen 3/2025](https://peraturan.go.id/files/Permendikdasmen-no-3-tahun-2025.pdf#page=21). Jalur dan jadwal harus sesuai petunjuk teknis setempat.

### Panitia penerimaan

- Admin dan operator membuat periode, mengatur jadwal WITA, jalur, berkas per jalur, kuota, dan arahan daftar ulang. Hanya satu periode aktif. Syarat yang sudah digunakan tidak berubah di tengah pengajuan. Tidak ada jadwal ataupun kuota rekaan.
- Admin dan operator dapat menghapus periode kosong setelah mengonfirmasi nama dan tahun ajarannya. Tampilkan peringatan tambahan bila periode aktif. Tolak penghapusan jika versi berubah atau masih ada data pendaftar dalam status apa pun, termasuk draf. Catat penghapusan di aktivitas dashboard.
- Daftar peserta dapat dicari menurut nama dan nomor, serta disaring menurut periode, jalur, dan status. Detail menampilkan data calon murid dan wali, usia per 1 Juli, lampiran privat, keputusan dan riwayat tindakan.
- Petugas menandai setiap berkas sah atau meminta perbaikan disertai alasan. Semua berkas wajib harus sah sebelum verifikasi akhir. Pengajuan terverifikasi dapat diputuskan berdasarkan hasil sekolah. Hitung kuota saat menyimpan keputusan agar dua petugas tidak menerima melebihi daya tampung.
- Simpan hash PIN, batasi percobaan, pisahkan dokumen pendaftaran dari media publik, validasi isi berkas di server, dan periksa otorisasi di setiap permintaan. Gunakan persetujuan orang tua atau wali sesuai [UU 27/2022 Pasal 25](https://peraturan.go.id/files/Salinan%2BUU%2BNomor%2B27%2BTahun%2B2022.pdf#page=13). Batasi penyimpanan sesuai kebijakan arsip sekolah.

### Pemulihan PIN

Lihat [langkah pemeriksaan nomor](docs/cek-nomor.png) dan [formulir email pada ponsel](docs/nomor-terverifikasi.png). Nomor pada gambar berasal dari simulasi.

1. Kolom PIN menerima tepat delapan angka 0–9, termasuk nol di awal. Pengetikan dan penempelan diperiksa di peramban. Server memeriksa panjang dan isi lagi. Saat membuat PIN, larang angka berurutan atau seluruhnya sama. Samakan kedua isian sebelum mengaktifkan tombol.
2. Tombol Lupa PIN tersedia di Cek status dan halaman pengumpulan berkas. Periksa nomor ke Supabase dahulu. Jika nomor tidak terdaftar, tampilkan kesalahan dan hentikan proses. Bila belum ada email wali, arahkan keluarga ke panitia.
3. Sesudah nomor ditemukan, izinkan pengisian email selama lima menit. Jika nomor diubah atau waktu habis, periksa ulang. Hanya kecocokan dengan email terdaftar yang membuat permintaan. Jangan tampilkan identitas anak atau alamat yang tersimpan saat memeriksa nomor.
4. Tampilkan antrean dan jumlah permintaan di bagian Pemulihan PIN pada `/dashboard/ppdb#pemulihan-pin`. Admin atau operator memverifikasi identitas wali melalui kontak terdaftar. Untuk arsip lama, panitia bisa menambahkan alamat email yang kosong satu kali. Permintaan yang belum ditanggapi kedaluwarsa dalam 48 jam.
5. Persetujuan menghasilkan tautan sekali pakai ke email wali. Jika layanan email belum aktif atau gagal, tampilkan draf dan instruksi pengiriman manual kepada petugas. Tautan berlaku 30 menit. Petugas bisa menolak, mencabut, atau mengirim ulang dengan membatalkan tautan lama. PIN disusun oleh keluarga. Riwayat tindakan tidak menyimpan PIN atau token.
6. Setelah PIN diganti, cabut semua sesi dan tautan lama. Wali perlu masuk kembali. Dua petugas yang bertindak bersamaan hanya bisa menyimpan satu keputusan untuk ID permintaan yang sama.

## 9. Acuan antarmuka pengelola

Ikuti [contoh dashboard](docs/dashboard-acuan.png) dengan warna merah putih sekolah dan huruf Inter. Sidebar mengelompokkan menu utama, publikasi, sekolah, dan pengaturan. Sorot halaman aktif. Sediakan akses situs publik serta menu geser pada layar kecil.

- Header memuat navigasi lokasi, Kotak pesan, dan [menu akun](docs/menu-akun.png). Tampilkan titik merah pada amplop dan jumlah pesan yang belum ditangani di sidebar. Menu akun memuat nama, peran, Akun saya, Ganti kata sandi, Lihat situs sekolah, dan Keluar. Menu menutup saat fokus berpindah atau Escape ditekan.
- Ringkasan memuat spanduk sekolah, dua pintasan menulis, lima metrik dengan tren tujuh hari, publikasi terbaru, informasi sekolah dan dua aktivitas terakhir yang bisa diperluas. Perubahan mengikuti data yang tersimpan.
- Pertahankan tampilan terang, jarak baca yang lega, ukuran sentuh memadai dan fokus keyboard yang terlihat. Pastikan isi dan menu tetap dapat diakses mulai lebar 320 piksel.

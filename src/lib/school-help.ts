export type HelpAnswer = {
  text: string
  href?: string
  label?: string
  suggestions?: string[]
}
export type HelpTopics = Record<string, HelpAnswer>
export type SchoolHelp = {
  topics: HelpTopics
  facilities: { name: string; answer: HelpAnswer }[]
}
export type Reply = { answer: HelpAnswer; topic: string; hidden?: boolean }

const guide: HelpAnswer = {
  text: 'Halo juga! Mau tanya soal pendaftaran atau ingin mengenal sekolah lebih dekat?',
  suggestions: ['Cara mendaftar', 'Lokasi sekolah', 'Daftar fasilitas'],
}
const contact = { href: '/kontak#pesan', label: 'Hubungi sekolah' }
const unknown: HelpAnswer = {
  text: 'Maaf, saya belum punya informasi itu. Mau bertanya langsung ke pihak sekolah?',
  ...contact,
  suggestions: ['Jadwal PPDB', 'Kontak sekolah', 'Jam belajar'],
}
const rules: [string, RegExp][] = [
  ['pin', /pin|pemulihan|lupa nomor|nomor (pendaftaran|registrasi) hilang/],
  ['privacy', /privasi|cookie|cookies|kuki|data pribadi/],
  ['identity', /npsn|nomor pokok sekolah/],
  ['principal', /kepala sekolah|kepsek|sambutan/],
  [
    'status',
    /status|cek pendaftaran|hasil (ppdb|seleksi|pendaftaran)|lolos|diterima|perbaikan|revisi|daftar ulang|verifikasi berkas|pengumuman ppdb/,
  ],
  ['fees', /biaya|bayar|uang pangkal|spp|gratis|tarif/],
  ['age', /usia|umur|batas tahun|tahun boleh|tahun bisa masuk/],
  ['domisili', /domisili|zonasi/],
  ['afirmasi', /afirmasi/],
  ['mutasi', /mutasi|pindah tugas/],
  ['documents', /berkas|syarat|persyaratan|dokumen|akta|kartu keluarga|unggah|upload|kk/],
  ['location', /jalur ke/],
  ['tracks', /jalur/],
  [
    'contact',
    /hubungi|menghubungi|kontak|telepon|telpon|tlp|telp|hp|whatsapp|wa|email|e mail|surel|kirim pesan/,
  ],
  [
    'registration',
    /(cara|bagaimana|gimana|langkah|alur|ingin|mau|bisa) (untuk )?(daftar|mendaftar|pendaftaran|registrasi)|daftar online|formulir|daftarkan|mendaftarkan|daftarin/,
  ],
  [
    'period',
    /jadwal (ppdb|spmb|pendaftaran)|ppdb|spmb|penerimaan|pendaftaran|daftar murid|pendaftar|pmb|kuota|daya tampung|masa daftar|buka pendaftaran|mulai daftar|kapan daftar/,
  ],
  ['location', /alamat(?! (e ?mail|surel))|lokasi|dimana|di mana|arah|maps|peta|rute|letak|jalan ke|jarak/],
  ['contact', /nomor/],
  ['accreditation', /akreditas|akreditasi|terakreditasi|peringkat/],
  ['history', /berdiri|berdirinya|didirikan|sejarah|asal usul|nama lama/],
  ['works', /karya|puisi|kolase/],
  ['gallery', /galeri|galery|foto|dokumentasi/],
  ['students', /jumlah (siswa|murid|peserta didik)|berapa (siswa|murid)|rombel|data murid/],
  ['staff', /guru|pengajar|pendidik|staf|staff|tenaga kependidikan|direktori/],
  [
    'hours',
    /jam|waktu belajar|hari sekolah|sekolah hari|jadwal belajar|jadwal sekolah|hari apa|masuk sekolah/,
  ],
  ['curriculum', /kurikulum/],
  [
    'facilities',
    /fasilitas|sarana|prasarana|ruang kelas|laboratorium|komputer|perpustakaan|perpus|wifi|internet/,
  ],
  ['students', /murid|siswa/],
  ['news', /berita|pengumuman|kabar|kegiatan terbaru/],
  ['profile', /profil|tentang sekolah|tentang sd|nama sekolah|sekolah apa|sekolah ini/],
]
const matchWords = (pattern: RegExp) => new RegExp('(?:^| )(?:' + pattern.source + ')(?= |$)')
const matchers = rules.map(([topic, pattern]) => ({ topic, pattern: matchWords(pattern) }))
const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/([a-z]{3,})nya\b/g, '$1')
    .trim()

export function answerQuestion(input: string, help: SchoolHelp, previous = ''): Reply {
  const q = normalize(input)
  const words = (pattern: RegExp) => matchWords(pattern).test(q)
  // Jangan tampilkan kembali kredensial atau nomor identitas dalam riwayat.
  if (
    /\d{6}/.test(input.replace(/[\s().+-]/g, '')) ||
    /\bwls\s*\d{4}\s*[a-z0-9]{6,}/.test(q) ||
    /\S+@\S+/.test(input) ||
    words(/nik|nisn|kata sandi|password|otp/)
  ) {
    return {
      hidden: true,
      topic: 'privacy',
      answer: {
        text: 'Untuk melindungi data pribadi, saya tidak menampilkan isian ini. Gunakan halaman Cek status untuk nomor pendaftaran dan PIN Anda.',
        href: '/ppdb/status',
        label: 'Cek status',
      },
    }
  }
  if (
    words(
      /siapa kamu|siapa anda|siapa wola|nama kamu|namamu|kamu siapa|wola bisa apa|apa yang bisa kamu lakukan/,
    )
  ) {
    return {
      topic: 'intro',
      answer: {
        ...guide,
        text: 'Saya Wola, asisten virtual sekolah. Saya bisa membantu mencari informasi PPDB, fasilitas, kegiatan, dan kontak sekolah.',
      },
    }
  }
  if (previous === 'unknown' && /^(iya|ya|boleh|mau|oke)( dong| kak)?$/.test(q))
    return { topic: 'contact', answer: help.topics.contact }
  if (/^assalamu ?alaikum\b/.test(q) && q.split(' ').length < 4)
    return {
      topic: 'intro',
      answer: {
        ...guide,
        text: 'Waalaikumsalam! Ada yang bisa saya bantu tentang sekolah atau pendaftaran?',
      },
    }
  if (
    /^(hai|hi|halo|hallo|hello|pagi|siang|sore|malam|selamat (pagi|siang|sore|malam)|assalamualaikum|bantuan|menu|wola)( kak| bot| wola| admin)?$/.test(
      q,
    )
  )
    return { topic: 'intro', answer: guide }
  if (words(/terima kasih|makasih|makasi|terimakasih|thanks/) && q.length < 32)
    return {
      topic: 'thanks',
      answer: { text: 'Sama-sama! Senang bisa membantu. Ada lagi yang ingin ditanyakan?' },
    }
  const facility = help.facilities.find(({ name }) => {
    const key = normalize(name)
    return key && (' ' + q + ' ').includes(' ' + key + ' ')
  })
  if (facility) return { topic: 'facilities', answer: facility.answer }
  const admissionContext = [
    'period',
    'registration',
    'age',
    'documents',
    'tracks',
    'domisili',
    'afirmasi',
    'mutasi',
  ].includes(previous)
  let topic = matchers.find(({ pattern }) => pattern.test(q))?.topic
  if (
    !topic &&
    admissionContext &&
    words(/kapan|dibuka|masih buka|sampai tanggal|tutup|jadwal|tanggal berapa/)
  )
    topic = 'period'
  if (!topic && admissionContext && /^(cara|gimana|bagaimana)( cara| dong| ya| tuh| kak| daftar)*$/.test(q))
    topic = 'registration'
  if (!topic && words(/daftar|mendaftar/)) topic = 'registration'
  if (!topic && words(/jadwal/)) topic = 'hours'
  if (topic && help.topics[topic]) return { topic, answer: help.topics[topic] }
  return { topic: 'unknown', answer: unknown }
}

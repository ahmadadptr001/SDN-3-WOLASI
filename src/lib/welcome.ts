import type { School, Site } from './schema'

// Editorial preview while the school prepares an approved message.
const draft = [
  'Selamat datang, Bapak, Ibu, dan anak-anak sekalian.',
  'Setiap anak di Wolasi punya cerita untuk dibawa pulang. Ada yang baru bisa membaca satu kalimat, ada pula yang hari ini berani mengangkat tangan untuk pertama kalinya. Bagi kami, keduanya layak dirayakan.',
  'Bapak dan Ibu bisa memulai percakapan sepulang sekolah dengan bertanya, “Apa yang paling membuatmu penasaran hari ini?” Dari jawabannya, kita bisa mengenali apa yang sedang anak sukai dan kapan ia membutuhkan bantuan.',
  'Kami mengundang keluarga untuk berbagi cerita itu dengan guru kelas. Terima kasih telah mendampingi anak-anak belajar, di rumah maupun di sekolah.',
]

export function welcomeContent(
  school: Pick<School, 'principal_name' | 'welcome_message'> & Partial<Pick<School, 'principal_image'>>,
  team: Site['team'],
) {
  const message = school.welcome_message?.trim()
  const paragraphs = message
    ? message
        .split(/\r?\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
    : draft
  const fold = paragraphs[0].length > 110 ? 1 : 2
  const principal = team.find((person) => person.role.trim().toLowerCase() === 'kepala sekolah')
  const name = school.principal_name?.trim() || principal?.name
  // Never associate an approved name or letter with the fictional portrait.
  const example = !name && !message && !school.principal_image
  const picture =
    school.principal_image ||
    (example ? 'kepala-sekolah-contoh' : name === principal?.name ? principal?.image : null)

  return {
    name: example ? 'Nur Aisyah Pradita, S.Pd.' : name,
    example,
    picture,
    paragraphs,
    fold,
    isDraft: !message,
  }
}

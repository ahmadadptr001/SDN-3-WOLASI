import 'server-only'
import type { Metadata } from 'next'
import { getSite } from './supabase'
import { pageContent, type PageKey } from './pages'

export async function publicMetadata(
  key: Exclude<PageKey, 'sumber'> | 'petunjuk-arah',
  title: string,
): Promise<Metadata> {
  const { pages, school } = await getSite()
  let description = school.intro
  if (key === 'petunjuk-arah')
    description = 'Peta dan rute menuju ' + school.name + ' di ' + school.address + ', ' + school.region + '.'
  else if (key === 'akreditasi')
    description =
      'Akreditasi ' +
      school.name +
      ' peringkat ' +
      school.accreditation +
      ' tahun ' +
      school.accreditation_year +
      '. Lihat riwayat dan nomor keputusan.'
  else {
    const content = pageContent(pages, key)
    if ('lead' in content) description = content.lead
  }
  return { title, description: description.replace(/\s+/g, ' ').slice(0, 240) }
}

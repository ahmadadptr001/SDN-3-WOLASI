import { z } from 'zod'
import { privateHeaders } from '@/lib/dashboard/session'
import { reply } from '@/lib/dashboard/auth'
import { committee } from '@/lib/ppdb/access'
import { admissionFailure, dbIssue } from '@/lib/ppdb/database'
import { admissionsBucket } from '@/lib/ppdb/storage'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { db } = await committee()
    const { id } = await params
    if (!z.uuid().safeParse(id).success) return reply(404, 'Berkas tidak ditemukan.')
    const result = await db
      .from('wolasi_ppdb_files')
      .select('object_path,mime,kind')
      .eq('id', id)
      .maybeSingle()
    dbIssue(result.error)
    const file = result.data
    if (!file) return reply(404, 'Berkas tidak ditemukan.')
    const stored = await db.storage.from(admissionsBucket).download(file.object_path)
    if (stored.error || !stored.data) return reply(503, 'Berkas belum bisa dibuka. Coba lagi.')
    const pdf = file.mime === 'application/pdf'
    const download = pdf || new URL(request.url).searchParams.has('unduh')
    return new Response(stored.data, {
      headers: {
        ...privateHeaders,
        'Content-Type': file.mime,
        'Content-Disposition':
          (download ? 'attachment' : 'inline') +
          '; filename="berkas-' +
          file.kind +
          (pdf ? '.pdf' : '.webp') +
          '"',
        'Content-Security-Policy': "sandbox; default-src 'none'",
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      },
    })
  } catch (error) {
    return admissionFailure(error)
  }
}

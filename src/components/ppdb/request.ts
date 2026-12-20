import type { Details } from '@/lib/ppdb/model'
export type ResponseData = {
  ok: boolean
  status: number
  message: string
  details?: Details
  id?: string
  revision?: number
  pin?: string
  code?: string
}

export async function sendAdmission(
  path: 'keluarga' | 'unggah' | 'panitia',
  payload: Record<string, unknown> | FormData,
): Promise<ResponseData> {
  try {
    const form = payload instanceof FormData
    const res = await fetch('/api/ppdb/' + path, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: form ? {} : { 'Content-Type': 'application/json' },
      body: form ? payload : JSON.stringify(payload),
    })
    const json = await res
      .json()
      .catch(() => ({
        message:
          res.status === 413
            ? 'Berkas terlalu besar. Gunakan ukuran hingga 4 MB.'
            : 'Permintaan tidak dapat diproses.',
      }))
    return { ...json, ok: res.ok, status: res.status }
  } catch {
    return {
      ok: false,
      status: 0,
      message: 'Koneksi terputus. Periksa status pendaftaran sebelum mencoba lagi.',
    }
  }
}

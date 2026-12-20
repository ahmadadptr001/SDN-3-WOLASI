import { z } from 'zod'
import { getSite } from '@/lib/supabase'
import { distanceBetween, roundPoint, routeLimit, type PathResult } from '@/lib/route'

const requestSchema = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  mode: z.enum(['driving', 'two-wheeler', 'walking']),
})
const costing = { driving: 'auto', 'two-wheeler': 'motorcycle', walking: 'pedestrian' } as const
const routeSchema = z.object({
  distance: z.number().nonnegative(),
  duration: z.number().nonnegative(),
  geometry: z.object({
    type: z.literal('LineString'),
    coordinates: z
      .array(z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]))
      .min(2)
      .max(routeLimit),
  }),
})
const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Robots-Tag': 'noindex' }
const error = (status: number, message: string) => Response.json({ message }, { status, headers })
const unavailable = () => error(503, 'Rute belum bisa dimuat. Coba lagi atau buka Google Maps.')
const noPath = () =>
  error(422, 'Jalur ke sekolah belum ditemukan. Coba titik awal lain atau buka Google Maps.')
// Batasi permintaan ke layanan demo per proses, tanpa menyimpan identitas atau koordinat.
let nextAllowed = 0
export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin')
    return error(403, 'Buka Petunjuk Arah di situs sekolah.')
  if (
    request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    Number(request.headers.get('content-length')) > 600
  )
    return error(400, 'Periksa data perjalanan.')
  const input = requestSchema.safeParse(await request.json().catch(() => null))
  if (!input.success) return error(400, 'Lokasi awal atau cara perjalanan belum sesuai.')
  const origin = roundPoint(input.data)
  const { school } = await getSite()
  const destination = { latitude: school.latitude, longitude: school.longitude }
  const client = process.env.VALHALLA_ROUTE_URL?.trim() || 'https://valhalla1.openstreetmap.de/route'
  if (client === 'https://valhalla1.openstreetmap.de/route') {
    const wait = Math.max(0, nextAllowed - Date.now())
    if (wait > 2400) return error(429, 'Layanan rute sedang sibuk. Coba lagi dalam beberapa detik.')
    nextAllowed = Date.now() + wait + 1100
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait))
  }
  if (request.signal.aborted) return error(408, 'Permintaan dibatalkan.')
  try {
    const url = new URL(client)
    if (url.protocol !== 'https:' || url.username || url.password) return unavailable()
    const res = await fetch(url, {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Id': 'sd-negeri-3-wolasi',
        'User-Agent': 'SD-Negeri-3-Wolasi/1.0 (school directions)',
      },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
      body: JSON.stringify({
        locations: [origin, destination].map((p) => ({ lat: p.latitude, lon: p.longitude })),
        costing: costing[input.data.mode],
        format: 'osrm',
        shape_format: 'geojson',
        units: 'kilometers',
        directions_type: 'none',
      }),
    })
    if (res.status === 429) return error(429, 'Layanan rute sedang sibuk. Coba lagi dalam beberapa detik.')
    if (!res.ok) return res.status >= 500 ? unavailable() : noPath()
    const response = await res.json()
    const parsed = routeSchema.safeParse(response?.routes?.[0])
    if (!parsed.success) return noPath()
    const { duration, distance, geometry } = parsed.data
    const points = geometry.coordinates.map(([lon, lat]): [number, number] => [lat, lon])
    const last = points[points.length - 1]
    const startGap = distanceBetween(origin, { latitude: points[0][0], longitude: points[0][1] })
    const endGap = distanceBetween(destination, { latitude: last[0], longitude: last[1] })
    if (startGap > 5000 || endGap > 5000 || distance < 1 || duration < 1) return noPath()
    const route: PathResult = {
      duration: Math.round(duration),
      distance: Math.round(distance),
      points,
      startGap: Math.round(startGap),
      endGap: Math.round(endGap),
    }
    return Response.json(route, { headers })
  } catch {
    return unavailable()
  }
}

export type Point = { latitude: number; longitude: number }
export type TravelMode = 'driving' | 'two-wheeler' | 'walking'
export type Stop = Point & { source: 'gps' | 'manual'; accuracy?: number }
export type PathResult = {
  distance: number
  duration: number
  points: [number, number][]
  startGap: number
  endGap: number
}
export const routeLimit = 50000
export const significantGap = 60
export const roundPoint = (point: Point): Point => ({
  latitude: Math.round(point.latitude * 10000) / 10000,
  longitude: Math.round(point.longitude * 10000) / 10000,
})
export function distanceBetween(a: Point, b: Point) {
  const rad = Math.PI / 180
  const dy = (b.latitude - a.latitude) * rad
  const dx = (b.longitude - a.longitude) * rad
  const h =
    Math.sin(dy / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dx / 2) ** 2
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)))
}
const formatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
export function formatDistance(meters: number) {
  if (meters < 1000) return Math.round(meters) + ' m'
  return formatter.format(meters / 1000) + ' km'
}
export function formatTime(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60))
  if (minutes < 60) return minutes + ' mnt'
  const remainder = minutes % 60
  return Math.floor(minutes / 60) + ' jam' + (remainder ? ' ' + remainder + ' mnt' : '')
}

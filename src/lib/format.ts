import type { School } from './schema'

export const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0)
export const photo = (image: string) =>
  image.startsWith('unggah-') ? '/media/' + image : '/images/' + image + '.webp'
export function tel(phone: string) {
  const digits = phone.replace(/\D/g, '')
  const prefix = digits.startsWith('62') || phone.trim().startsWith('+') ? '+' : ''
  return 'tel:' + (digits.startsWith('0') ? '+62' + digits.slice(1) : prefix + digits)
}
export const locationUrl = ({ latitude, longitude }: Pick<School, 'latitude' | 'longitude'>) =>
  'https://www.google.com/maps?q=' + latitude + ',' + longitude
export const directionUrl = (
  { latitude, longitude }: Pick<School, 'latitude' | 'longitude'>,
  mode = 'driving',
  origin?: Pick<School, 'latitude' | 'longitude'>,
) =>
  'https://www.google.com/maps/dir/?api=1&destination=' +
  latitude +
  '%2C' +
  longitude +
  '&travelmode=' +
  encodeURIComponent(mode) +
  (origin ? '&origin=' + encodeURIComponent(origin.latitude + ',' + origin.longitude) : '')
export function dateText(d: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Makassar', ...options }).format(new Date(d))
}
export const grade = ['I', 'II', 'III', 'IV', 'V', 'VI']

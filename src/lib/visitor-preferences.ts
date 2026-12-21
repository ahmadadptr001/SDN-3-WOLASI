'use client'

import { useSyncExternalStore } from 'react'

export type CookieChoice = 'accept' | 'reject' | 'skip'
const key = 'wolasi-pilihan-cookie-v1'
const cookie = 'wolasi-galeri'
const change = 'wolasi-cookie-change'
const lifetime = 180 * 86400000
let temporary: CookieChoice | undefined

function storedPreference() {
  const [choice, time] = (localStorage.getItem(key) ?? '').split(':')
  const age = Date.now() - Number(time)
  if ((choice === 'accept' || choice === 'reject') && age >= 0 && age < lifetime)
    return { choice, seconds: Math.floor((lifetime - age) / 1000) } as const
}

function readChoice(): CookieChoice | 'ask' {
  if (temporary) return temporary
  try {
    const preference = storedPreference()
    if (preference) return preference.choice
    if (sessionStorage.getItem(key) === 'skip') return 'skip'
  } catch {
    // Jika penyimpanan diblokir, persetujuan hanya berlaku selama halaman terbuka.
  }
  return 'ask'
}

function subscribe(update: () => void) {
  const refresh = (event: StorageEvent) => {
    if (event.key !== key && event.key !== null) return
    temporary = undefined
    update()
  }
  window.addEventListener('storage', refresh)
  window.addEventListener(change, update)
  window.addEventListener('pageshow', update)
  return () => {
    window.removeEventListener('storage', refresh)
    window.removeEventListener(change, update)
    window.removeEventListener('pageshow', update)
  }
}

export function useCookieChoice() {
  return useSyncExternalStore(subscribe, readChoice, () => null)
}

function writeGallery(value: string) {
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  try {
    const lifetime = value ? Math.min(30 * 86400, storedPreference()?.seconds ?? 0) : 0
    document.cookie =
      cookie +
      '=' +
      encodeURIComponent(value) +
      '; Path=/galeri; Max-Age=' +
      lifetime +
      '; SameSite=Lax' +
      secure
  } catch {
    // Galeri tetap dapat digunakan tanpa cookie.
  }
}

export function chooseCookies(choice: CookieChoice) {
  temporary = choice
  try {
    if (choice === 'skip') {
      localStorage.removeItem(key)
      sessionStorage.setItem(key, 'skip')
    } else {
      localStorage.setItem(key, choice + ':' + Date.now())
      sessionStorage.removeItem(key)
    }
    temporary = undefined
  } catch {
    // Gunakan pilihan dalam memori sampai pengunjung memuat ulang halaman.
  }
  if (choice !== 'accept') writeGallery('')
  window.dispatchEvent(new Event(change))
}

export function rememberGallery(category: string) {
  if (temporary || readChoice() !== 'accept') return
  writeGallery(category === 'Semua' ? '' : category)
}

// The server and the first browser render both show the unfiltered public collection.
function readGallery() {
  if (readChoice() !== 'accept') return ''
  try {
    const entry = document.cookie.split('; ').find((pair) => pair.startsWith(cookie + '='))
    return entry ? decodeURIComponent(entry.slice(cookie.length + 1)) : ''
  } catch {
    return ''
  }
}

export function useSavedGallery() {
  return useSyncExternalStore(subscribe, readGallery, () => '')
}

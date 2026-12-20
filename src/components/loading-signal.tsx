'use client'

import { useLayoutEffect } from 'react'

// Tunggu konten di layar saja. Gambar di luar layar tetap bisa dimuat saat digulir.
async function waitForFirstPaint() {
  await new Promise(requestAnimationFrame)
  const images = Array.from(document.querySelectorAll<HTMLImageElement>('main img')).filter((img) => {
    if (img.complete || !img.src || img.closest('[aria-hidden="true"]')) return false
    const rect = img.getBoundingClientRect()
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.left < innerWidth &&
      rect.right > 0 &&
      rect.top < innerHeight &&
      rect.bottom > 0
    )
  })
  await Promise.allSettled([document.fonts.ready, ...images.map((image) => image.decode())])
  await new Promise(requestAnimationFrame)
}

// Respons tautan, halaman, dan data dashboard dapat selesai pada waktu berbeda.
let currentLoad = 0

export function LoadingSignal() {
  useLayoutEffect(() => {
    const screen = document.getElementById('page-loading')
    if (!screen) return
    currentLoad++
    delete screen.dataset.finishing
    return () => {
      const load = ++currentLoad
      screen.dataset.finishing = ''
      // Jangan menahan halaman tanpa batas jika salah satu gambar gagal dimuat.
      const finish = () => {
        if (load === currentLoad) delete screen.dataset.finishing
      }
      const timeout = window.setTimeout(finish, 3000)
      const release = () => {
        clearTimeout(timeout)
        finish()
      }
      void waitForFirstPaint().then(release, release)
    }
  }, [])

  return <span data-page-loading="" hidden />
}

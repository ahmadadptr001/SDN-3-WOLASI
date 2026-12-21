import assert from 'node:assert/strict'
import { test } from '@playwright/test'
import { adjust, frame, initialCrop, rotate } from '../src/lib/dashboard/crop'

test('Foto guru persegi dapat digeser ke kedua tepi tanpa ruang kosong', () => {
  const source = { width: 1800, height: 600 }
  const initial = initialCrop('guru')
  const centered = frame(source, initial)
  assert.deepEqual([centered.w, centered.h, centered.x, centered.y], [600, 600, 900, 300])
  const right = adjust(source, initial, {}, 5, 9)
  assert.equal(frame(source, right).x, 300)
  const left = adjust(source, right, {}, -8, -10)
  assert.equal(frame(source, left).x, 1500)
  assert.equal(frame(source, left).y, 300)
  const zoom = adjust(source, left, { zoom: 200 })
  assert.equal(frame(source, zoom).w, 300)
  assert.equal(frame(source, zoom).x, 1500)
})

test('Foto fasilitas mulai dengan rasio kartu dan dapat diposisikan ulang setelah diputar', () => {
  const source = { width: 1980, height: 1200 }
  const crop = initialCrop('fasilitas')
  const original = frame(source, crop)
  assert.equal(original.w, source.width)
  assert.equal(original.h, source.height)
  const turned = rotate(source, crop)
  const shifted = frame(source, adjust(source, turned, { zoom: 150 }, 0, -3))
  assert.equal(shifted.w / shifted.h, 1.65)
  assert.equal(shifted.y + shifted.h / 2, source.width)
})

test('Perbesaran, putaran dan semua rasio galeri tetap di dalam gambar', () => {
  for (const source of [
    { width: 1200, height: 850 },
    { width: 600, height: 1650 },
  ]) {
    const initial = initialCrop('galeri')
    const full = frame(source, initial)
    assert.equal(full.w, source.width)
    assert.equal(full.h, source.height)
    let crop = initial
    for (let turn = 0; turn < 4; turn++) {
      for (const ratio of [0, 1, 0.8, 4 / 3, 16 / 9]) {
        for (const zoom of [10, 100, 145, 400, 900]) {
          for (const offset of [-2, 0, 3]) {
            crop = adjust(source, crop, { ratio, zoom }, offset, -offset)
            const { w, h, x, y, width, height } = frame(source, crop)
            assert.ok(crop.zoom >= 100 && crop.zoom <= 400)
            assert.ok(Math.abs(w / h - (ratio || width / height)) < 1e-9)
            assert.ok(x - w / 2 >= -1e-9 && y - h / 2 >= -1e-9)
            assert.ok(x + w / 2 <= width + 1e-9 && y + h / 2 <= height + 1e-9)
          }
        }
      }
      crop = rotate(source, crop)
    }
    assert.equal(crop.turns, 0)
  }
})

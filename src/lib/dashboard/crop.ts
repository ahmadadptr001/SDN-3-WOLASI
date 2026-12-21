export type Size = { width: number; height: number }
export type PhotoTarget = 'guru' | 'fasilitas' | 'galeri'
export type Crop = { x: number; y: number; zoom: number; ratio: number; turns: number }
export const facilityRatio = 1.65
export const initialCrop = (target: PhotoTarget): Crop => ({
  x: 0.5,
  y: 0.5,
  zoom: 100,
  ratio: target === 'guru' ? 1 : target === 'fasilitas' ? facilityRatio : 0,
  turns: 0,
})

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

// The centre is a fraction of the rotated image, independent of the screen size.
export function frame(source: Size, crop: Crop) {
  const width = crop.turns % 2 ? source.height : source.width
  const height = crop.turns % 2 ? source.width : source.height
  const ratio = crop.ratio || width / height
  const h = Math.min(height, width / ratio) * (100 / crop.zoom)
  const w = h * ratio
  const x = clamp(crop.x * width, w / 2, width - w / 2)
  const y = clamp(crop.y * height, h / 2, height - h / 2)
  return { width, height, w, h, x, y, ratio }
}

export function adjust(source: Size, crop: Crop, changes: Partial<Crop>, dx = 0, dy = 0): Crop {
  const next = { ...crop, ...changes }
  next.zoom = clamp(next.zoom, 100, 400)
  const { width, height, w, h, x, y } = frame(source, next)
  return {
    ...next,
    x: clamp(x - dx * w, w / 2, width - w / 2) / width,
    y: clamp(y - dy * h, h / 2, height - h / 2) / height,
  }
}

export function rotate(source: Size, crop: Crop) {
  return adjust(source, crop, { turns: (crop.turns + 1) % 4, x: 1 - crop.y, y: crop.x })
}

export function drawCrop(canvas: HTMLCanvasElement, image: HTMLImageElement, crop: Crop, maxSide: number) {
  const { w, h, x, y, width: fullWidth, height: fullHeight } = frame(image, crop)
  const scale = Math.min(1, maxSide / Math.max(w, h))
  const width = Math.max(1, Math.round(w * scale))
  const height = Math.max(1, Math.round(h * scale))
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Kanvas tidak tersedia.')
  ctx.resetTransform()
  ctx.clearRect(0, 0, width, height)
  ctx.imageSmoothingQuality = 'high'
  ctx.scale(width / w, height / h)
  ctx.translate((w + fullWidth) / 2 - x, (h + fullHeight) / 2 - y)
  ctx.rotate((crop.turns * Math.PI) / 2)
  ctx.drawImage(image, -image.width / 2, -image.height / 2)
}

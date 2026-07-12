import { WIDTH_DOTS } from './constants'
import { applyDither, type DitherMethod } from './dither'

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`画像を読み込めません: ${src.slice(0, 64)}...`))
    img.src = src
  })
}

const bitmapCache = new Map<string, HTMLCanvasElement>()
const MAX_CACHE_ENTRIES = 20

export async function getCachedImageBitmap(
  src: string,
  widthDots = WIDTH_DOTS,
  ditherMethod: DitherMethod = 'floyd-steinberg',
): Promise<HTMLCanvasElement> {
  const cacheKey = `${widthDots}:${ditherMethod}:${src}`
  const cached = bitmapCache.get(cacheKey)
  if (cached) {
    bitmapCache.delete(cacheKey)
    bitmapCache.set(cacheKey, cached)
    return cached
  }

  const img = await loadImageElement(src)
  const canvas = renderImageToBitmap(img, widthDots, ditherMethod)

  if (bitmapCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = bitmapCache.keys().next().value
    if (oldestKey !== undefined) bitmapCache.delete(oldestKey)
  }
  bitmapCache.set(cacheKey, canvas)
  return canvas
}

export function renderImageToBitmap(
  img: HTMLImageElement,
  widthDots = WIDTH_DOTS,
  ditherMethod: DitherMethod = 'floyd-steinberg',
): HTMLCanvasElement {
  const scale = widthDots / img.naturalWidth
  const heightDots = Math.max(1, Math.round(img.naturalHeight * scale))

  const offscreen = document.createElement('canvas')
  offscreen.width = widthDots
  offscreen.height = heightDots
  const octx = offscreen.getContext('2d')
  if (!octx) throw new Error('2D canvas context is not available')
  octx.imageSmoothingEnabled = true
  octx.imageSmoothingQuality = 'high'
  octx.fillStyle = 'white'
  octx.fillRect(0, 0, widthDots, heightDots)
  octx.drawImage(img, 0, 0, widthDots, heightDots)

  if (ditherMethod === 'color') return offscreen

  const imageData = octx.getImageData(0, 0, widthDots, heightDots)
  const { data } = imageData
  const gray = new Float32Array(widthDots * heightDots)
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  }
  const bw = applyDither(gray, widthDots, heightDots, ditherMethod)

  const out = document.createElement('canvas')
  out.width = widthDots
  out.height = heightDots
  const outCtx = out.getContext('2d')
  if (!outCtx) throw new Error('2D canvas context is not available')
  const outData = outCtx.createImageData(widthDots, heightDots)
  for (let p = 0; p < bw.length; p++) {
    const v = bw[p]
    outData.data[p * 4] = v
    outData.data[p * 4 + 1] = v
    outData.data[p * 4 + 2] = v
    outData.data[p * 4 + 3] = 255
  }
  outCtx.putImageData(outData, 0, 0)

  return out
}

export type DitherMethod = 'none' | 'floyd-steinberg' | 'atkinson' | 'bayer' | 'halftone' | 'color'

function thresholdOnly(gray: Float32Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray(gray.length)
  for (let i = 0; i < gray.length; i++) out[i] = gray[i] < 128 ? 0 : 255
  return out
}

export function floydSteinbergDither(
  gray: Float32Array,
  width: number,
  height: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const oldVal = gray[idx]
      const newVal = oldVal < 128 ? 0 : 255
      out[idx] = newVal
      const err = oldVal - newVal

      if (x + 1 < width) gray[idx + 1] += (err * 7) / 16
      if (x - 1 >= 0 && y + 1 < height) gray[idx + width - 1] += (err * 3) / 16
      if (y + 1 < height) gray[idx + width] += (err * 5) / 16
      if (x + 1 < width && y + 1 < height) gray[idx + width + 1] += (err * 1) / 16
    }
  }
  return out
}

function atkinsonDither(gray: Float32Array, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const oldVal = gray[idx]
      const newVal = oldVal < 128 ? 0 : 255
      out[idx] = newVal
      const err = (oldVal - newVal) / 8

      if (x + 1 < width) gray[idx + 1] += err
      if (x + 2 < width) gray[idx + 2] += err
      if (y + 1 < height) {
        if (x - 1 >= 0) gray[idx + width - 1] += err
        gray[idx + width] += err
        if (x + 1 < width) gray[idx + width + 1] += err
      }
      if (y + 2 < height) gray[idx + width * 2] += err
    }
  }
  return out
}

function buildBayerMatrix(n: number): number[][] {
  if (n === 1) return [[0]]
  const half = buildBayerMatrix(n / 2)
  const halfSize = n / 2
  const result: number[][] = Array.from({ length: n }, () => new Array(n).fill(0))
  for (let y = 0; y < halfSize; y++) {
    for (let x = 0; x < halfSize; x++) {
      const v = half[y][x] * 4
      result[y][x] = v
      result[y][x + halfSize] = v + 2
      result[y + halfSize][x] = v + 3
      result[y + halfSize][x + halfSize] = v + 1
    }
  }
  return result
}

const BAYER_SIZE = 8
const BAYER_MATRIX = buildBayerMatrix(BAYER_SIZE)

function bayerDither(gray: Float32Array, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height)
  const n2 = BAYER_SIZE * BAYER_SIZE
  for (let y = 0; y < height; y++) {
    const row = BAYER_MATRIX[y % BAYER_SIZE]
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const threshold = ((row[x % BAYER_SIZE] + 0.5) / n2) * 255
      out[idx] = gray[idx] < threshold ? 0 : 255
    }
  }
  return out
}

function halftoneDither(
  gray: Float32Array,
  width: number,
  height: number,
  cellSize = 4,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height).fill(255)
  const maxRadius = (cellSize / 2) * Math.SQRT2

  for (let by = 0; by < height; by += cellSize) {
    const cellH = Math.min(cellSize, height - by)
    for (let bx = 0; bx < width; bx += cellSize) {
      const cellW = Math.min(cellSize, width - bx)

      let sum = 0
      let count = 0
      for (let y = by; y < by + cellH; y++) {
        for (let x = bx; x < bx + cellW; x++) {
          sum += gray[y * width + x]
          count++
        }
      }
      const avg = sum / count
      const darkness = (255 - avg) / 255
      const radius = Math.sqrt(darkness) * maxRadius
      if (radius <= 0) continue
      const r2 = radius * radius
      const cx = bx + cellW / 2 - 0.5
      const cy = by + cellH / 2 - 0.5

      for (let y = by; y < by + cellH; y++) {
        const dy = y - cy
        for (let x = bx; x < bx + cellW; x++) {
          const dx = x - cx
          if (dx * dx + dy * dy <= r2) out[y * width + x] = 0
        }
      }
    }
  }
  return out
}

export function applyDither(
  gray: Float32Array,
  width: number,
  height: number,
  method: DitherMethod,
): Uint8ClampedArray {
  switch (method) {
    case 'none':
      return thresholdOnly(gray)
    case 'atkinson':
      return atkinsonDither(gray, width, height)
    case 'bayer':
      return bayerDither(gray, width, height)
    case 'halftone':
      return halftoneDither(gray, width, height)
    case 'floyd-steinberg':
    default:
      return floydSteinbergDither(gray, width, height)
  }
}

import { DEFAULT_FONT_SIZE, LINE_HEIGHT_RATIO, MARGIN, WIDTH_DOTS } from './constants'
import type { DitherMethod } from './dither'
import { getCachedImageBitmap } from './image'
import { wrapText } from './wrapText'

export interface RenderOptions {
  fontFamily?: string
  fontSize?: number
  heightDots?: number
  lineHeightRatio?: number
  widthDots?: number
  ditherMethod?: DitherMethod
}

type Block =
  { type: 'text'; lines: string[] } | { type: 'image'; canvas: HTMLCanvasElement; color: boolean }

const IMAGE_LINE_RE = /^!\[[^\]]*\]\((\S+)\)$/

async function buildBlocks(
  text: string,
  measure: CanvasRenderingContext2D,
  maxWidth: number,
  widthDots: number,
  ditherMethod: DitherMethod,
): Promise<Block[]> {
  const blocks: Block[] = []
  let textBuffer: string[] = []

  const flushText = () => {
    if (textBuffer.length === 0) return
    const lines = wrapText(textBuffer.join('\n'), measure, maxWidth)
    blocks.push({ type: 'text', lines })
    textBuffer = []
  }

  for (const line of text.split('\n')) {
    const m = line.trim().match(IMAGE_LINE_RE)
    if (!m) {
      textBuffer.push(line)
      continue
    }
    flushText()
    try {
      const canvas = await getCachedImageBitmap(m[1], widthDots, ditherMethod)
      blocks.push({ type: 'image', canvas, color: ditherMethod === 'color' })
    } catch {
      textBuffer.push(line)
    }
  }
  flushText()
  return blocks
}

export async function renderReceipt(
  text: string,
  options: RenderOptions = {},
): Promise<HTMLCanvasElement> {
  const fontFamily = options.fontFamily ?? 'BIZ UDGothic'
  const fontSize = options.fontSize ?? DEFAULT_FONT_SIZE
  const widthDots = options.widthDots ?? WIDTH_DOTS
  const ditherMethod = options.ditherMethod ?? 'floyd-steinberg'
  const font = `${fontSize}px "${fontFamily}"`

  const measure = document.createElement('canvas').getContext('2d')
  if (!measure) throw new Error('2D canvas context is not available')
  measure.font = font

  const maxWidth = widthDots - MARGIN * 2
  const body = text.trim() === '' ? ' ' : text
  const blocks = await buildBlocks(body, measure, maxWidth, widthDots, ditherMethod)
  const lineHeightRatio = options.lineHeightRatio ?? LINE_HEIGHT_RATIO
  const lineH = Math.round(fontSize * lineHeightRatio)

  let contentH = MARGIN * 2
  for (const b of blocks) {
    contentH += b.type === 'text' ? lineH * b.lines.length : b.canvas.height
  }
  const pageH = options.heightDots ?? Math.max(contentH, fontSize + MARGIN * 2)

  const canvas = document.createElement('canvas')
  canvas.width = widthDots
  canvas.height = Math.max(1, pageH)

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas context is not available')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = 'black'
  ctx.font = font
  ctx.textBaseline = 'top'

  const skipThresholdRow = new Uint8Array(canvas.height)

  let y = MARGIN
  for (const b of blocks) {
    if (b.type === 'text') {
      for (const line of b.lines) {
        ctx.fillText(line, MARGIN, y)
        y += lineH
      }
    } else {
      ctx.drawImage(b.canvas, 0, y)
      if (b.color) {
        for (let yy = y; yy < y + b.canvas.height; yy++) skipThresholdRow[yy] = 1
      }
      y += b.canvas.height
    }
  }

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = img.data
  for (let yy = 0; yy < canvas.height; yy++) {
    if (skipThresholdRow[yy]) continue
    const rowStart = yy * canvas.width * 4
    const rowEnd = rowStart + canvas.width * 4
    for (let i = rowStart; i < rowEnd; i += 4) {
      const v = d[i] > 127 ? 255 : 0
      d[i] = v
      d[i + 1] = v
      d[i + 2] = v
    }
  }
  ctx.putImageData(img, 0, 0)

  return canvas
}

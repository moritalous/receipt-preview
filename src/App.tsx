import { useEffect, useRef, useState } from 'react'
import { DEFAULT_FONT_SIZE, DOTS_PER_MM, LINE_HEIGHT_RATIO, WIDTH_DOTS } from './print/constants'
import type { DitherMethod } from './print/dither'
import { renderReceipt } from './print/render'

const FONT_OPTIONS = [
  { label: 'BIZ UDGothic', value: 'BIZ UDGothic' },
  { label: 'BIZ UDMincho', value: 'BIZ UDMincho' },
]

const ZOOM_OPTIONS = [1, 2, 3, 4]

const LINE_HEIGHT_OPTIONS = [
  { label: '1.0', value: 1.0 },
  { label: '1.3', value: 1.3 },
  { label: '1.6', value: LINE_HEIGHT_RATIO },
  { label: '2.2', value: 2.2 },
]

const PAPER_WIDTH_OPTIONS = [
  { label: '48mm', value: WIDTH_DOTS },
  { label: '58mm', value: Math.round(58 * DOTS_PER_MM) },
]

const DITHER_OPTIONS: { label: string; value: DitherMethod }[] = [
  { label: '無変換', value: 'color' },
  { label: '単純2値化', value: 'none' },
  { label: 'Floyd–Steinberg', value: 'floyd-steinberg' },
  { label: 'Atkinson', value: 'atkinson' },
  { label: 'Bayer', value: 'bayer' },
  { label: 'Halftone', value: 'halftone' },
]

const SAMPLE_TEXT = `お会計レシート
------------------------
コーヒー          ¥400
サンドイッチ      ¥350
------------------------
合計              ¥750

ありがとうございました。`

function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function App() {
  const [text, setText] = useState(SAMPLE_TEXT)
  const [fontFamily, setFontFamily] = useState(FONT_OPTIONS[0].value)
  const [fontSize, setFontSize] = useState(DEFAULT_FONT_SIZE)
  const [lineHeightRatio, setLineHeightRatio] = useState(LINE_HEIGHT_OPTIONS[0].value)
  const [widthDots, setWidthDots] = useState(PAPER_WIDTH_OPTIONS[1].value)
  const [ditherMethod, setDitherMethod] = useState<DitherMethod>('floyd-steinberg')
  const [zoom, setZoom] = useState(1)
  const previewRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    let cancelled = false
    document.fonts.load(`${fontSize}px "${fontFamily}"`).finally(async () => {
      if (cancelled) return
      const canvas = await renderReceipt(text, {
        fontFamily,
        fontSize,
        lineHeightRatio,
        widthDots,
        ditherMethod,
      })
      if (cancelled || !previewRef.current) return
      canvas.style.width = `${canvas.width * zoom}px`
      canvas.style.height = `${canvas.height * zoom}px`
      canvas.style.imageRendering = 'pixelated'
      canvas.className = 'border border-gray-400 bg-white shadow-sm'
      previewRef.current.replaceChildren(canvas)
      canvasRef.current = canvas
    })
    return () => {
      cancelled = true
    }
  }, [text, fontFamily, fontSize, lineHeightRatio, widthDots, ditherMethod, zoom])

  const handleDownload = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `receipt-${Date.now()}.png`
      a.click()
      URL.revokeObjectURL(url)
    }, 'image/png')
  }

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const item = Array.from(e.clipboardData.items).find((it) => it.type.startsWith('image/'))
    if (!item) return
    e.preventDefault()
    const file = item.getAsFile()
    if (!file) return

    const dataUrl = await blobToDataURL(file)
    const textarea = textareaRef.current
    const start = textarea?.selectionStart ?? text.length
    const end = textarea?.selectionEnd ?? text.length
    const before = text.slice(0, start)
    const after = text.slice(end)

    const leadingNewline = before.length > 0 && !before.endsWith('\n') ? '\n' : ''
    const trailingNewline = after.length > 0 && !after.startsWith('\n') ? '\n' : ''
    const insertion = `${leadingNewline}![pasted image](${dataUrl})${trailingNewline}`

    setText(before + insertion + after)
    const newCursor = (before + insertion).length
    requestAnimationFrame(() => {
      textarea?.setSelectionRange(newCursor, newCursor)
      textarea?.focus()
    })
  }

  return (
    <div className="flex h-full w-full flex-col bg-gray-100 text-gray-900">
      <header className="border-b border-gray-300 bg-white shadow-sm">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <h1 className="text-lg font-bold">レシートプレビュー</h1>
        </div>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-4 p-4 md:flex-row">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-gray-300 bg-white shadow-sm">
          <textarea
            ref={textareaRef}
            className="flex-1 resize-none border-0 p-4 font-mono text-sm outline-none"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={handlePaste}
            spellCheck={false}
          />
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-gray-300 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-4 border-b border-gray-300 px-4 py-2 text-sm">
            <label className="flex items-center gap-1">
              用紙幅:
              <select
                className="rounded border border-gray-300 px-1 py-0.5"
                value={widthDots}
                onChange={(e) => setWidthDots(Number(e.target.value))}
              >
                {PAPER_WIDTH_OPTIONS.map((o) => (
                  <option key={o.label} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1">
              フォント:
              <select
                className="rounded border border-gray-300 px-1 py-0.5"
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1">
              文字サイズ:
              <input
                type="number"
                min={8}
                max={64}
                className="w-16 rounded border border-gray-300 px-1 py-0.5"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value) || DEFAULT_FONT_SIZE)}
              />
              px
            </label>
            <label className="flex items-center gap-1">
              行間:
              <select
                className="rounded border border-gray-300 px-1 py-0.5"
                value={lineHeightRatio}
                onChange={(e) => setLineHeightRatio(Number(e.target.value))}
              >
                {LINE_HEIGHT_OPTIONS.map((o) => (
                  <option key={o.label} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1">
              画像:
              <select
                className="rounded border border-gray-300 px-1 py-0.5"
                value={ditherMethod}
                onChange={(e) => setDitherMethod(e.target.value as DitherMethod)}
              >
                {DITHER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1">
              表示倍率:
              <select
                className="rounded border border-gray-300 px-1 py-0.5"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              >
                {ZOOM_OPTIONS.map((z) => (
                  <option key={z} value={z}>
                    {z}x
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={handleDownload}
              className="rounded border border-gray-400 bg-gray-100 px-2 py-0.5 hover:bg-gray-200"
            >
              PNGダウンロード
            </button>
          </div>
          <div className="flex-1 overflow-auto bg-gray-50 p-4">
            <div ref={previewRef} className="inline-block" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default App

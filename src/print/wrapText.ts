import { LINE_END_FORBIDDEN, LINE_START_FORBIDDEN } from './constants'

function isWordChar(ch: string): boolean {
  return /^[A-Za-z0-9'-]$/.test(ch)
}

export function wrapText(text: string, ctx: CanvasRenderingContext2D, maxWidth: number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    if (para === '') {
      lines.push('')
      continue
    }
    let cur = ''
    for (const ch of para) {
      if (cur === '' || ctx.measureText(cur + ch).width <= maxWidth) {
        cur += ch
        continue
      }
      if (LINE_START_FORBIDDEN.has(ch)) {
        lines.push(cur + ch)
        cur = ''
        continue
      }
      let carry = ch
      if (isWordChar(ch)) {
        const sp = cur.lastIndexOf(' ')
        if (sp > 0) {
          const tail = Array.from(cur.slice(sp + 1))
          if (tail.length > 0 && tail.every(isWordChar)) {
            carry = tail.join('') + ch
            cur = cur.slice(0, sp)
          }
        }
      }
      if (cur.length > 1 && LINE_END_FORBIDDEN.has(cur[cur.length - 1])) {
        carry = cur[cur.length - 1] + carry
        cur = cur.slice(0, -1)
      }
      lines.push(cur)
      cur = carry.replace(/^ +/, '')
    }
    lines.push(cur)
  }
  return lines
}

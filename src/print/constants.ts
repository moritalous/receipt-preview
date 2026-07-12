export const DPI = 203
export const DOTS_PER_MM = DPI / 25.4
export const WIDTH_DOTS = 384
export const DEFAULT_FONT_SIZE = 24
export const MARGIN = 8
export const LINE_HEIGHT_RATIO = 1.6

export const LINE_START_FORBIDDEN = new Set(
  Array.from(
    '。、．，，」』）】〉》”’!?！？…‥ーぁぃぅぇぉっゃゅょゎ' +
      'ァィゥェォッャュョヮヵヶ々〜ゝゞヽヾ:;：；)]}､｡',
  ),
)

export const LINE_END_FORBIDDEN = new Set(Array.from('「『（【〈《“‘([{｢'))

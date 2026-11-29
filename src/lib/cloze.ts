const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff]/
const OPENING = new Set(['（', '「', '『', '(', '【', '［', '〈', '《'])

export type ClozeSpan = {
  start: number
  end: number
}

function isKanji(char: string): boolean {
  return KANJI.test(char)
}

/** Blank the whole kanji run that contains the word, so 職員 inside 職員室 does not leave 室 behind. */
export function clozeSpan(sentence: string, target: { lemma: string; surface?: string }): ClozeSpan | null {
  const surface = target.surface?.trim()
  const lemma = target.lemma.trim()
  const needle = surface && sentence.includes(surface) ? surface : lemma
  if (!needle) return null
  const at = sentence.indexOf(needle)
  if (at < 0) return null
  let start = at
  let end = at + needle.length
  while (start > 0 && isKanji(sentence.charAt(start - 1))) start -= 1
  while (end < sentence.length && isKanji(sentence.charAt(end))) end += 1
  return absorbStrandedStop(sentence, { start, end })
}

/**
 * A blank that is the whole phrase must not leave 。 sitting after it.
 * 今日は雨。 keeps its period, because the phrase still has words.
 */
export function absorbStrandedStop(sentence: string, span: ClozeSpan): ClozeSpan {
  if (sentence.charAt(span.end) !== '。') return span
  for (let i = span.start - 1; i >= 0; i -= 1) {
    const char = sentence.charAt(i)
    if (char === '。' || char === '！' || char === '？') break
    if (!OPENING.has(char)) return span
  }
  return { start: span.start, end: span.end + 1 }
}

/** The blanked word is not a readable token. Neighbors stay text. */
export function clozeTokenMarks(
  surfaces: string[],
  span: ClozeSpan | null,
): Array<'text' | 'blank' | 'skip'> {
  if (!span) return surfaces.map(() => 'text')
  let at = 0
  let used = false
  return surfaces.map((surface) => {
    const start = at
    const end = at + surface.length
    at = end
    const overlaps = start < span.end && end > span.start
    if (!overlaps) return 'text'
    if (used) return 'skip'
    used = true
    return 'blank'
  })
}

export function applyCloze(sentence: string, target: { lemma: string; surface?: string }, blank = '——'): string {
  const span = clozeSpan(sentence, target)
  if (!span) return sentence
  return `${sentence.slice(0, span.start)}${blank}${sentence.slice(span.end)}`
}

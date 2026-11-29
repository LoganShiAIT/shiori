const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff]/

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
  return { start, end }
}

export function applyCloze(sentence: string, target: { lemma: string; surface?: string }, blank = '——'): string {
  const span = clozeSpan(sentence, target)
  if (!span) return sentence
  return `${sentence.slice(0, span.start)}${blank}${sentence.slice(span.end)}`
}

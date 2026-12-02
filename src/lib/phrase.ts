export type PhraseToken = {
  surface: string
  reading: string
}

export type PhraseSlice = {
  text: string
  reading: string
  start: number
  end: number
}

const KANA = /[\u3040-\u30ff]/

/** Drop furigana and tags so a drag becomes the written sentence. */
export function stripRubyMarkup(fragment: string): string {
  return fragment
    .replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\u200b/g, '')
    .normalize('NFC')
}

function kanaOf(token: PhraseToken): string {
  const reading = token.reading.normalize('NFC').trim()
  if (reading && KANA.test(reading)) return reading
  const surface = token.surface.normalize('NFC')
  if (KANA.test(surface)) return surface
  return reading
}

/** A drag inside one line. One token, or fewer than 2 / more than 24 characters, stays a normal lookup. */
export function phraseSlice(tokens: readonly PhraseToken[], start: number, end: number): PhraseSlice | null {
  const line = tokens.map((token) => token.surface).join('')
  const from = Math.max(0, Math.min(start, end))
  const to = Math.min(line.length, Math.max(start, end))
  if (to <= from) return null
  const text = line.slice(from, to)
  const length = [...text.normalize('NFC')].length
  if (length < 2 || length > 24) return null
  let cursor = 0
  const hit: PhraseToken[] = []
  for (const token of tokens) {
    const next = cursor + token.surface.length
    if (next > from && cursor < to) hit.push(token)
    cursor = next
  }
  if (hit.length < 2) return null
  return { text, reading: hit.map(kanaOf).join(''), start: from, end: to }
}

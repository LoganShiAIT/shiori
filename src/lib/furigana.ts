import { isKanji } from 'wanakana'

export type Segment = {
  text: string
  ruby?: string
}

export function isKanjiChar(ch: string): boolean {
  if (ch === '々' || ch === '〆') return true
  return isKanji(ch)
}

export function toHiraganaReading(reading: string | undefined): string {
  if (!reading || reading === '*') return ''
  let out = ''
  for (const ch of reading) {
    const code = ch.codePointAt(0) ?? 0
    if (code >= 0x30a1 && code <= 0x30f6) out += String.fromCodePoint(code - 0x60)
    else out += ch
  }
  return out
}

function kanaOf(ch: string): string {
  if (ch === 'ヶ' || ch === 'ヵ') return 'か'
  return toHiraganaReading(ch)
}

function reconstruct(segments: Segment[]): string {
  let out = ''
  for (const segment of segments) {
    if (segment.ruby) {
      out += segment.ruby
      continue
    }
    for (const ch of segment.text) {
      if (isKanjiChar(ch)) return '\u0000'
      out += kanaOf(ch)
    }
  }
  return out
}

function cleanup(segments: Segment[]): Segment[] {
  const merged: Segment[] = []
  for (const segment of segments) {
    if (!segment.text) continue
    const next = !segment.ruby || segment.ruby === segment.text ? { text: segment.text } : segment
    const prev = merged[merged.length - 1]
    if (prev && !prev.ruby && !next.ruby) prev.text += next.text
    else merged.push({ ...next })
  }
  return merged
}

function alignInner(surface: string, reading: string): Segment[] {
  const chars = [...surface]
  const readingChars = [...reading]
  const segments: Segment[] = []
  let ri = 0
  let i = 0

  while (i < chars.length) {
    if (!isKanjiChar(chars[i]!)) {
      const text = chars[i]!
      segments.push({ text })
      if (readingChars[ri] === kanaOf(text)) ri += 1
      i += 1
      continue
    }

    let kanji = ''
    while (i < chars.length && isKanjiChar(chars[i]!)) {
      kanji += chars[i]
      i += 1
    }

    let kanaAfter = ''
    let look = i
    while (look < chars.length && !isKanjiChar(chars[look]!)) {
      kanaAfter += chars[look]
      look += 1
    }

    const rest = readingChars.slice(ri).join('')
    if (!kanaAfter) {
      if (rest) segments.push({ text: kanji, ruby: rest })
      else segments.push({ text: kanji })
      ri = readingChars.length
      continue
    }

    const kanaKey = [...kanaAfter].map((ch) => kanaOf(ch)).join('')
    const idx = rest.indexOf(kanaKey)
    if (idx >= 0) {
      const ruby = rest.slice(0, idx)
      segments.push(ruby ? { text: kanji, ruby } : { text: kanji })
      ri += idx
    } else {
      segments.push(rest ? { text: kanji, ruby: rest } : { text: kanji })
      ri = readingChars.length
    }
  }

  return segments
}

export function alignFurigana(surface: string, reading: string | undefined): Segment[] {
  const hira = toHiraganaReading(reading)
  const chars = [...surface]
  if (!hira || chars.every((ch) => !isKanjiChar(ch))) return [{ text: surface }]

  const aligned = alignInner(surface, hira)
  if (reconstruct(aligned) === hira) return cleanup(aligned)
  return [{ text: surface, ruby: hira }]
}

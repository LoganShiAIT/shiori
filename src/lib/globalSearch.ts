import { toHiraganaReading } from './furigana.ts'

export const GLOBAL_SEARCH_PREVIEW = 20

export type SearchReach = 'script' | 'all'

export const SEARCH_REACHES: SearchReach[] = ['script', 'all']

export const SEARCH_REACH_LABEL: Record<SearchReach, '本篇' | '全部原稿'> = {
  script: '本篇',
  all: '全部原稿',
}

export const SEARCH_MISS = '没有找到'

export type SearchLine = {
  scriptId: string
  title: string
  line: number
  speaker: string
  text: string
  reading: string
  translation: string
}

export type GlobalHit = {
  scriptId: string
  title: string
  line: number
  speaker: string
  text: string
  start: number
  end: number
}

function fold(value: string): string {
  return value.normalize('NFC').trim().toLocaleLowerCase()
}

function kana(value: string): string {
  return toHiraganaReading(fold(value)).replace(/\s+/g, '')
}

function codePoints(value: string): string[] {
  return [...value]
}

/** A short window around the query, with indexes into that window. */
export function searchDigest(text: string, query: string, limit = 48): { text: string; start: number; end: number } {
  const clean = text.normalize('NFC').trim()
  const chars = codePoints(clean)
  const needle = fold(query)
  const hay = fold(clean)
  const at = needle ? hay.indexOf(needle) : -1
  if (at < 0 || chars.length <= limit) {
    const shown = chars.length > limit ? `${chars.slice(0, limit).join('')}…` : clean
    if (at < 0) return { text: shown, start: -1, end: -1 }
    const start = codePoints(clean.slice(0, at)).length
    const end = start + codePoints(clean.slice(at, at + needle.length)).length
    if (end <= codePoints(shown).length) return { text: shown, start, end }
    return { text: shown, start: -1, end: -1 }
  }
  const startChars = codePoints(clean.slice(0, at)).length
  const needleChars = codePoints(needle).length
  let from = Math.max(0, startChars - Math.floor((limit - needleChars) / 2))
  let to = Math.min(chars.length, from + limit)
  from = Math.max(0, to - limit)
  const prefix = from > 0 ? '…' : ''
  const suffix = to < chars.length ? '…' : ''
  const body = chars.slice(from, to).join('')
  const start = prefix.length + (startChars - from)
  return { text: `${prefix}${body}${suffix}`, start, end: start + needleChars }
}

export function searchAllManuscripts(lines: readonly SearchLine[], query: string): GlobalHit[] {
  const needle = fold(query)
  if (!needle) return []
  const needleKana = kana(query)
  const hits: GlobalHit[] = []
  for (const line of lines) {
    const text = fold(line.text)
    const speaker = fold(line.speaker)
    const translation = fold(line.translation)
    const reading = kana(line.reading)
    const matched =
      text.includes(needle) ||
      speaker.includes(needle) ||
      translation.includes(needle) ||
      (needleKana.length > 0 && reading.includes(needleKana))
    if (!matched) continue
    const digest = searchDigest(line.text, query)
    hits.push({
      scriptId: line.scriptId,
      title: line.title.trim() || line.scriptId,
      line: line.line,
      speaker: line.speaker.trim(),
      text: digest.text,
      start: digest.start,
      end: digest.end,
    })
  }
  return hits
}

export function visibleSearchHits<T>(hits: readonly T[], expanded: boolean, preview = GLOBAL_SEARCH_PREVIEW): T[] {
  if (expanded || hits.length <= preview) return [...hits]
  return hits.slice(0, preview)
}

export function searchMoreLabel(rest: number): string {
  return `更多 ${rest} 条`
}

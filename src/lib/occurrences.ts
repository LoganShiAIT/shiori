import { toHiraganaReading } from './furigana.ts'

export type OccurrenceLine = {
  text: string
  speaker?: string
}

export type OccurrenceToken = {
  lemma: string
}

export type OccurrenceHit = {
  line: number
  speaker: string
  text: string
}

export const OCCURRENCE_PREVIEW = 3

function wordKey(value: string): string {
  return value.normalize('NFC').trim()
}

/**
 * Other sentences in this manuscript that use the same dictionary form.
 * The current line is left out, and the same sentence is listed once.
 */
export function otherOccurrences(
  lines: readonly OccurrenceLine[],
  tokens: readonly (readonly OccurrenceToken[])[],
  lemma: string,
  currentLine: number,
): OccurrenceHit[] {
  const key = wordKey(lemma)
  if (!key) return []
  const seen = new Set<string>()
  const hits: OccurrenceHit[] = []
  lines.forEach((line, index) => {
    const text = wordKey(line.text)
    if (index === currentLine) {
      if (text) seen.add(text)
      return
    }
    const row = tokens[index] ?? []
    if (!text || !row.some((token) => wordKey(token.lemma) === key)) return
    if (seen.has(text)) return
    seen.add(text)
    hits.push({ line: index, speaker: line.speaker?.trim() ?? '', text: line.text.normalize('NFC').trim() })
  })
  return hits
}

export function elsewhereLabel(count: number): string {
  return `本稿还出现于（${count} 处）`
}

export function elsewhereMoreLabel(rest: number): string {
  return `展开其余 ${rest} 处`
}

export function visibleOccurrences<T>(hits: readonly T[], expanded: boolean, preview = OCCURRENCE_PREVIEW): T[] {
  if (expanded || hits.length <= preview) return [...hits]
  return hits.slice(0, preview)
}

export type ManuscriptBook = {
  id: string
  title: string
  lines: readonly { text: string; speaker?: string }[]
  tokens: readonly (readonly { lemma: string; surface?: string; reading?: string }[])[]
}

export type ManuscriptHit = {
  scriptId: string
  title: string
  count: number
  line: number
  speaker: string
  text: string
}

function kanaKey(value: string | undefined): string {
  return toHiraganaReading(wordKey(value ?? '')).replace(/\s+/g, '')
}

function tokenMatches(
  token: { lemma: string; surface?: string; reading?: string },
  query: { lemma: string; surface?: string; reading?: string },
): boolean {
  const lemma = wordKey(query.lemma)
  const tokenLemma = wordKey(token.lemma)
  if (lemma && tokenLemma === lemma) return true
  const surface = wordKey(query.surface ?? '')
  const tokenSurface = wordKey(token.surface ?? '')
  if (surface && (tokenSurface === surface || tokenLemma === surface)) return true
  const reading = kanaKey(query.reading)
  if (reading.length >= 2 && kanaKey(token.reading) === reading) return true
  return false
}

export function sentenceDigest(text: string, limit = 42): string {
  const clean = wordKey(text)
  const chars = [...clean]
  if (chars.length <= limit) return clean
  return `${chars.slice(0, limit).join('')}…`
}

/** One example from each other manuscript that uses this word. */
export function otherManuscripts(
  books: readonly ManuscriptBook[],
  currentId: string,
  query: { lemma: string; surface?: string; reading?: string },
): ManuscriptHit[] {
  if (!wordKey(query.lemma) && !wordKey(query.surface ?? '') && kanaKey(query.reading).length < 2) return []
  const hits: ManuscriptHit[] = []
  for (const book of books) {
    if (!book.id || book.id === currentId) continue
    let count = 0
    let lineIndex = -1
    for (let index = 0; index < book.lines.length; index += 1) {
      const row = book.tokens[index] ?? []
      const found = row.reduce((sum, token) => sum + (tokenMatches(token, query) ? 1 : 0), 0)
      if (found === 0) continue
      count += found
      if (lineIndex < 0) lineIndex = index
    }
    if (lineIndex < 0 || count === 0) continue
    const line = book.lines[lineIndex]
    if (!line) continue
    hits.push({
      scriptId: book.id,
      title: book.title.trim() || book.id,
      count,
      line: lineIndex,
      speaker: line.speaker?.trim() ?? '',
      text: sentenceDigest(line.text),
    })
  }
  return hits
}

export function otherManuscriptLabel(count: number): string {
  return `其他原稿（${count}）`
}

export function otherManuscriptMoreLabel(rest: number): string {
  return `更多 ${rest} 篇`
}

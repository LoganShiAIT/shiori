import { knownLemma } from './known.ts'

export type ReadableLine = {
  type: string
  text: string
  speaker?: string
}

export type LineScope = 'all' | 'unknown' | 'mark'

export const LINE_SCOPES: LineScope[] = ['all', 'unknown', 'mark']

export const LINE_SCOPE_LABEL: Record<LineScope, '全部句' | '含生词' | '书签'> = {
  all: '全部句',
  unknown: '含生词',
  mark: '书签',
}

export const BOOKMARK_EMPTY = '这篇还没有书签'

const STOP_POS = new Set(['助詞', '助動詞', '記号', 'フィラー', '接頭詞'])

export type FreshToken = {
  lemma: string
  clickable: boolean
  pos: string
}

/** A content word that is still unknown. Particles and punctuation do not count. */
export function lineHasFreshWord(tokens: readonly FreshToken[] | undefined, known: ReadonlySet<string>): boolean {
  if (!tokens) return false
  return tokens.some((token) => {
    if (!token.clickable || STOP_POS.has(token.pos)) return false
    const lemma = knownLemma(token.lemma)
    return Boolean(lemma) && !known.has(lemma)
  })
}

const MARK_KEY = 'shiori.marks'

export type MarkStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function manuscriptSpeakers(lines: readonly ReadableLine[]): string[] {
  const names: string[] = []
  for (const line of lines) {
    if (line.type !== 'speech') continue
    const name = line.speaker?.trim() ?? ''
    if (name && !names.includes(name)) names.push(name)
  }
  return names
}

export function lineMatches(line: ReadableLine, query: string, speaker: string | null): boolean {
  if (speaker && (line.type !== 'speech' || (line.speaker?.trim() ?? '') !== speaker)) return false
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return true
  const text = line.text.toLocaleLowerCase()
  const name = (line.speaker ?? '').toLocaleLowerCase()
  return text.includes(needle) || name.includes(needle)
}

export function filterManuscript(
  lines: readonly ReadableLine[],
  query: string,
  speaker: string | null,
  scope: LineScope = 'all',
  bookmarks: readonly number[] = [],
  fresh: readonly boolean[] = [],
): number[] {
  const indexes: number[] = []
  lines.forEach((line, index) => {
    if (!lineMatches(line, query, speaker)) return
    if (scope === 'unknown' && !fresh[index]) return
    if (scope === 'mark' && !bookmarks.includes(index)) return
    indexes.push(index)
  })
  return indexes
}

export function bookmarkScopeLabel(count: number): string {
  return count > 0 ? `书签 (${count})` : LINE_SCOPE_LABEL.mark
}

export function filterActive(query: string, speaker: string | null, scope: LineScope = 'all'): boolean {
  return query.trim().length > 0 || Boolean(speaker) || scope !== 'all'
}

export function filterCountLabel(shown: number, total: number): string {
  return `${shown} / ${total} 句`
}

export function filterMissLabel(shown: number, active: boolean): string | null {
  if (active && shown === 0) return '没有这句。'
  return null
}

export function resumeLabel(line: number): string {
  return `续读第 ${line + 1} 句`
}

export function usableMark(line: number | null, length: number): number | null {
  if (line == null || !Number.isInteger(line) || line < 0 || line >= length) return null
  return line
}

export type ScriptMark = {
  lines: number[]
  latest: number
}

export type MarkBook = Record<string, ScriptMark>

function cleanLines(values: readonly unknown[]): number[] {
  const lines: number[] = []
  for (const value of values) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) continue
    if (!lines.includes(value)) lines.push(value)
  }
  return lines
}

function parseScriptMark(raw: unknown): ScriptMark | null {
  if (typeof raw === 'number') {
    const lines = cleanLines([raw])
    const latest = lines[0]
    return latest == null ? null : { lines, latest }
  }
  if (Array.isArray(raw)) {
    const lines = cleanLines(raw)
    const latest = lines[lines.length - 1]
    return latest == null ? null : { lines, latest }
  }
  if (!raw || typeof raw !== 'object') return null
  const record = raw as { lines?: unknown; latest?: unknown }
  const lines = cleanLines(Array.isArray(record.lines) ? record.lines : [])
  if (lines.length === 0) return null
  const latest = typeof record.latest === 'number' && lines.includes(record.latest) ? record.latest : lines[lines.length - 1]!
  return { lines, latest }
}

/** A bare number is the old one-line bookmark. */
export function normalizeMarks(value: unknown): MarkBook {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const marks: MarkBook = {}
  for (const [id, raw] of Object.entries(value)) {
    if (!id.trim()) continue
    const parsed = parseScriptMark(raw)
    if (parsed) marks[id] = parsed
  }
  return marks
}

/** Incoming marks for a manuscript are added. The incoming latest wins. */
export function mergeMarks(local: MarkBook | undefined, incoming: MarkBook | undefined): MarkBook {
  const next: MarkBook = { ...normalizeMarks(local) }
  for (const [id, mark] of Object.entries(normalizeMarks(incoming))) {
    const here = next[id]
    if (!here) {
      next[id] = mark
      continue
    }
    const lines = [...here.lines]
    for (const line of mark.lines) {
      if (!lines.includes(line)) lines.push(line)
    }
    next[id] = { lines, latest: lines.includes(mark.latest) ? mark.latest : here.latest }
  }
  return next
}

export function loadMarks(store: MarkStore | null): MarkBook {
  if (!store) return {}
  const raw = store.getItem(MARK_KEY)
  if (!raw) return {}
  try {
    return normalizeMarks(JSON.parse(raw))
  } catch {
    return {}
  }
}

export function saveMarks(store: MarkStore | null, marks: MarkBook): void {
  store?.setItem(MARK_KEY, JSON.stringify(marks))
}

export function rememberLine(marks: MarkBook, scriptId: string, line: number): MarkBook {
  const id = scriptId.trim()
  if (!id || !Number.isInteger(line) || line < 0) return marks
  const current = marks[id]
  if (current?.lines.includes(line) && current.latest === line) return marks
  const lines = current ? current.lines.filter((item) => item !== line) : []
  lines.push(line)
  return { ...marks, [id]: { lines, latest: line } }
}

export function forgetLine(marks: MarkBook, scriptId: string): MarkBook {
  if (!(scriptId in marks)) return marks
  const next = { ...marks }
  delete next[scriptId]
  return next
}

export function toggleMark(marks: MarkBook, scriptId: string, line: number): MarkBook {
  const id = scriptId.trim()
  if (!id || !Number.isInteger(line) || line < 0) return marks
  const current = marks[id]
  if (current?.lines.includes(line)) {
    const lines = current.lines.filter((item) => item !== line)
    if (lines.length === 0) return forgetLine(marks, id)
    const latest = current.latest === line ? lines[lines.length - 1]! : current.latest
    return { ...marks, [id]: { lines, latest } }
  }
  return rememberLine(marks, id, line)
}

export function bookmarkLines(marks: MarkBook, scriptId: string | null, length: number): number[] {
  if (!scriptId) return []
  const mark = marks[scriptId]
  if (!mark) return []
  return mark.lines.filter((line) => line >= 0 && line < length).sort((a, b) => a - b)
}

export function latestBookmark(marks: MarkBook, scriptId: string | null, length: number): number | null {
  if (!scriptId) return null
  const mark = marks[scriptId]
  if (!mark) return null
  if (mark.latest >= 0 && mark.latest < length && mark.lines.includes(mark.latest)) return mark.latest
  const lines = bookmarkLines(marks, scriptId, length)
  return lines[lines.length - 1] ?? null
}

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
  bookmark: number | null = null,
  fresh: readonly boolean[] = [],
): number[] {
  const indexes: number[] = []
  lines.forEach((line, index) => {
    if (!lineMatches(line, query, speaker)) return
    if (scope === 'unknown' && !fresh[index]) return
    if (scope === 'mark' && index !== bookmark) return
    indexes.push(index)
  })
  return indexes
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

export function normalizeMarks(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const marks: Record<string, number> = {}
  for (const [id, line] of Object.entries(value)) {
    if (!id.trim() || typeof line !== 'number' || !Number.isInteger(line) || line < 0) continue
    marks[id] = line
  }
  return marks
}

/** Backup marks overwrite the same manuscript. Marks for other manuscripts stay. */
export function mergeMarks(
  local: Record<string, number> | undefined,
  incoming: Record<string, number> | undefined,
): Record<string, number> {
  return { ...normalizeMarks(local), ...normalizeMarks(incoming) }
}

export function loadMarks(store: MarkStore | null): Record<string, number> {
  if (!store) return {}
  const raw = store.getItem(MARK_KEY)
  if (!raw) return {}
  try {
    return normalizeMarks(JSON.parse(raw))
  } catch {
    return {}
  }
}

export function saveMarks(store: MarkStore | null, marks: Record<string, number>): void {
  store?.setItem(MARK_KEY, JSON.stringify(marks))
}

export function rememberLine(marks: Record<string, number>, scriptId: string, line: number): Record<string, number> {
  const id = scriptId.trim()
  if (!id || !Number.isInteger(line) || line < 0) return marks
  if (marks[id] === line) return marks
  return { ...marks, [id]: line }
}

export function forgetLine(marks: Record<string, number>, scriptId: string): Record<string, number> {
  if (!(scriptId in marks)) return marks
  const next = { ...marks }
  delete next[scriptId]
  return next
}

export function toggleMark(marks: Record<string, number>, scriptId: string, line: number): Record<string, number> {
  if (markedLine(marks, scriptId) === line) return forgetLine(marks, scriptId)
  return rememberLine(marks, scriptId, line)
}

export function markedLine(marks: Record<string, number>, scriptId: string | null): number | null {
  if (!scriptId) return null
  const line = marks[scriptId]
  return typeof line === 'number' ? line : null
}

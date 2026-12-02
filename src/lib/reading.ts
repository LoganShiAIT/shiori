export type ReadableLine = {
  type: string
  text: string
  speaker?: string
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

export function filterManuscript(lines: readonly ReadableLine[], query: string, speaker: string | null): number[] {
  const indexes: number[] = []
  lines.forEach((line, index) => {
    if (lineMatches(line, query, speaker)) indexes.push(index)
  })
  return indexes
}

export function filterActive(query: string, speaker: string | null): boolean {
  return query.trim().length > 0 || Boolean(speaker)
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

export function loadMarks(store: MarkStore | null): Record<string, number> {
  if (!store) return {}
  const raw = store.getItem(MARK_KEY)
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const marks: Record<string, number> = {}
    for (const [id, value] of Object.entries(parsed)) {
      if (!id.trim() || typeof value !== 'number' || !Number.isInteger(value) || value < 0) continue
      marks[id] = value
    }
    return marks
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

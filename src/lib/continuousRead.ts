import { withoutWrappingParens } from './speech.ts'

export function readButtonLabel(playing: boolean): '连读' | '停读' {
  return playing ? '停读' : '连读'
}

/** Lines that still have something to say after stage parentheses are removed. */
export function audibleIndexes(lines: readonly { text: string }[], visible: readonly number[]): number[] {
  return visible.filter((index) => withoutWrappingParens(lines[index]?.text ?? '').trim().length > 0)
}

/** Selected line wins, then the bookmark, then the first visible line. */
export function readStart(visible: readonly number[], selectedLine: number | null, bookmarkLine: number | null): number | null {
  if (visible.length === 0) return null
  if (selectedLine != null && visible.includes(selectedLine)) return selectedLine
  if (bookmarkLine != null && visible.includes(bookmarkLine)) return bookmarkLine
  return visible[0] ?? null
}

/** From the start line through the last visible line. Earlier lines are not repeated. */
export function readOrder(visible: readonly number[], start: number): number[] {
  const at = visible.indexOf(start)
  if (at < 0) return [...visible]
  return visible.slice(at)
}

export function advanceRead(queue: readonly number[], current: number): number | null {
  const at = queue.indexOf(current)
  if (at < 0) return null
  return queue[at + 1] ?? null
}

export function readProgress(visible: readonly number[], current: number): string | null {
  const at = visible.indexOf(current)
  if (at < 0) return null
  return `${at + 1} / ${visible.length}`
}

export type ReadSession = {
  id: number
  visible: number[]
  queue: number[]
  current: number | null
}

export function openReadSession(
  visible: readonly number[],
  selectedLine: number | null,
  bookmarkLine: number | null,
  id = 1,
): ReadSession | null {
  const start = readStart(visible, selectedLine, bookmarkLine)
  if (start == null) return null
  return { id, visible: [...visible], queue: readOrder(visible, start), current: start }
}

/** A late end from an older session, or a stopped one, does not move on. */
export function advanceSession(session: ReadSession, endedLine: number, liveId: number): ReadSession {
  if (session.id !== liveId || session.current !== endedLine) return session
  return { ...session, current: advanceRead(session.queue, endedLine) }
}

export function closeSession(session: ReadSession): ReadSession {
  return { ...session, id: session.id + 1, current: null }
}

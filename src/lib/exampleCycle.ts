import { otherManuscripts, otherOccurrences, type ManuscriptBook } from './occurrences.ts'

export const CYCLE_LABEL = '换一句'

export type CycleExample = {
  scriptId: string
  title: string
  line: number
  speaker: string
  text: string
  origin: boolean
}

type CycleCard = {
  lemma: string
  surface?: string
  reading: string
  sentence: string
  speaker: string
  scriptId?: string
  scriptTitle?: string
  lineIndex?: number
}

function clean(value: string | undefined): string {
  return (value ?? '').normalize('NFC').trim()
}

/** The saved sentence first, then the same index the sidenote uses. One step past the end returns to the original. */
export function cycleExamples(card: CycleCard, books: readonly ManuscriptBook[]): CycleExample[] {
  const scriptId = clean(card.scriptId)
  const book = books.find((item) => item.id === scriptId)
  const title = clean(book?.title) || clean(card.scriptTitle)
  const sentence = clean(card.sentence)
  let line = card.lineIndex ?? -1
  if (book && (line < 0 || clean(book.lines[line]?.text) !== sentence)) {
    line = book.lines.findIndex((item) => clean(item.text) === sentence)
  }
  const origin: CycleExample = {
    scriptId,
    title,
    line,
    speaker: clean(card.speaker),
    text: sentence,
    origin: true,
  }
  const same = book
    ? otherOccurrences(book.lines, book.tokens, card.lemma, line).map((hit) => ({
        scriptId: book.id,
        title: book.title.trim() || book.id,
        line: hit.line,
        speaker: hit.speaker,
        text: hit.text,
        origin: false,
      }))
    : []
  const foreign = otherManuscripts(books, scriptId, {
    lemma: card.lemma,
    surface: card.surface,
    reading: card.reading,
  }).map((hit) => {
    const source = books.find((item) => item.id === hit.scriptId)
    return {
      scriptId: hit.scriptId,
      title: hit.title,
      line: hit.line,
      speaker: hit.speaker,
      text: clean(source?.lines[hit.line]?.text) || hit.text,
      origin: false,
    }
  })
  const seen = new Set<string>()
  const turns: CycleExample[] = []
  for (const item of [origin, ...same, ...foreign]) {
    if (!item.text) continue
    const key = `${item.scriptId}\n${item.text}`
    if (seen.has(key)) continue
    seen.add(key)
    turns.push(item)
  }
  return turns
}

export function nextCycle(index: number, length: number): number {
  if (length <= 1) return 0
  const at = ((index % length) + length) % length
  return (at + 1) % length
}

export function showCycle(turns: readonly CycleExample[]): boolean {
  return turns.length > 1
}

import { isClosingMark } from './speech.ts'

const MIN_TAIL = 8
const MAX_KEEP = 18

function isClosingChar(char: string): boolean {
  return isClosingMark(char)
}

function endsPhrase(surface: string): boolean {
  if (isClosingMark(surface)) return true
  const last = [...surface].at(-1)
  return Boolean(last && isClosingChar(last))
}

function graphemes(text: string): number {
  return [...text].length
}

/** Split after 。 、 and the other closing marks, keeping each mark with the phrase before it. */
export function phrasePieces(text: string): string[] {
  const pieces: string[] = []
  let start = 0
  for (let i = 0; i < text.length; i += 1) {
    if (isClosingChar(text[i] ?? '')) {
      pieces.push(text.slice(start, i + 1))
      start = i + 1
    }
  }
  if (start < text.length) pieces.push(text.slice(start))
  return pieces.filter((piece) => piece.length > 0)
}

/** A short tail such as だけ。 or け。 is pulled back to the previous phrase. */
export function balancedPieces(text: string, minTail = MIN_TAIL): string[] {
  const pieces = phrasePieces(text)
  while (pieces.length > 1 && graphemes(pieces[pieces.length - 1] ?? '') < minTail) {
    const last = pieces.pop()
    if (!last) break
    pieces[pieces.length - 1] = `${pieces[pieces.length - 1] ?? ''}${last}`
  }
  return pieces
}

export type WrapUnit = { indexes: number[]; keep: boolean }

/**
 * Break only at phrase boundaries. A phrase that would leave け。 or だけ。
 * alone is kept with the words in front of it. A very long phrase may still
 * wrap, but its tail stays together and never starts with 。.
 */
export function phraseGroups(surfaces: string[], minTail = MIN_TAIL, maxKeep = MAX_KEEP): WrapUnit[] {
  const phrases: number[][] = []
  let current: number[] = []
  surfaces.forEach((surface, index) => {
    current.push(index)
    if (endsPhrase(surface)) {
      phrases.push(current)
      current = []
    }
  })
  if (current.length > 0) phrases.push(current)

  const lengthOf = (indexes: number[]) => indexes.reduce((sum, index) => sum + graphemes(surfaces[index] ?? ''), 0)
  while (phrases.length > 1 && lengthOf(phrases[phrases.length - 1] ?? []) < minTail) {
    const last = phrases.pop()
    if (!last) break
    phrases[phrases.length - 1]?.push(...last)
  }

  const units: WrapUnit[] = []
  for (const indexes of phrases) {
    if (lengthOf(indexes) <= maxKeep) {
      units.push({ indexes, keep: true })
      continue
    }
    let tail = indexes.length
    let tailLength = 0
    while (tail > 0 && tailLength < minTail) {
      tail -= 1
      tailLength += graphemes(surfaces[indexes[tail] ?? 0] ?? '')
    }
    while (tail > 0 && isClosingMark(surfaces[indexes[tail] ?? 0] ?? '')) tail -= 1
    indexes.slice(0, tail).forEach((index) => units.push({ indexes: [index], keep: false }))
    const rest = indexes.slice(tail)
    if (rest.length > 0) units.push({ indexes: rest, keep: true })
  }
  return units.filter((unit) => unit.indexes.length > 0)
}

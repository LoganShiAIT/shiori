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

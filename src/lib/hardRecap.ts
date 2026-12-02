import type { GradeName } from './schedule.ts'

/** Cards marked 重来 or 困难 this round, in the order they were first marked. */
export function noteHardCard(ids: readonly string[], id: string, grade: GradeName): string[] {
  const without = ids.filter((item) => item !== id)
  if (grade !== 'again' && grade !== 'hard') return without
  if (ids.includes(id)) return [...ids]
  return [...ids, id]
}

export function dropHardCard(ids: readonly string[], id: string): string[] {
  return ids.filter((item) => item !== id)
}

export function hardRecapCopy(count: number): { line: string; action: string } | null {
  if (count <= 0) return null
  return {
    line: `本轮有 ${count} 张评了重来或困难`,
    action: `把这 ${count} 张再过一遍`,
  }
}

export type RecapCard = {
  id: string
  lemma: string
  reading: string
  surface?: string
  sentence?: string
  scriptId?: string
  scriptTitle?: string
  lineIndex?: number
}

function recapKey(card: RecapCard): string {
  return (card.surface || card.lemma).normalize('NFC').trim()
}

function hasSource(card: RecapCard): boolean {
  return Boolean(card.scriptId && card.sentence?.trim())
}

/** One row per headword, in the order they were first marked hard. Prefer a row that can jump. */
export function hardWordRows<T extends RecapCard>(ids: readonly string[], cards: readonly T[]): T[] {
  const byId = new Map(cards.map((card) => [card.id, card]))
  const rows = new Map<string, T>()
  for (const id of ids) {
    const card = byId.get(id)
    if (!card || !recapKey(card)) continue
    const key = recapKey(card)
    const prev = rows.get(key)
    if (!prev || (!hasSource(prev) && hasSource(card))) rows.set(key, card)
  }
  return [...rows.values()]
}

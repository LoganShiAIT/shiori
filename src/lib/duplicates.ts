export type DuplicateCard = {
  id: string
  deckId: string
  lemma: string
  reading: string
  meaning: string
  note?: string
  fsrs: { reps: number; stability: number }
}

export const DUPLICATE_MERGED = '已合并为一张'
export const DUPLICATE_MERGE = '合并为一张'

export function lemmaKey(lemma: string): string {
  return lemma.normalize('NFC').replace(/\s+/g, '')
}

export function duplicateLabel(groups: number): string {
  return `重复词 (${groups} 组)`
}

/** Groups of the same headword inside one deck. A single card is not a group. */
export function duplicateGroups(cards: readonly DuplicateCard[], deckId: string): DuplicateCard[][] {
  const groups = new Map<string, DuplicateCard[]>()
  for (const card of cards) {
    if (card.deckId !== deckId) continue
    const key = lemmaKey(card.lemma)
    if (!key) continue
    const list = groups.get(key) ?? []
    list.push(card)
    groups.set(key, list)
  }
  return [...groups.values()].filter((group) => group.length >= 2)
}

export type MergePlan = {
  keepId: string
  dropIds: string[]
  reading: string
  meaning: string
  note: string
}

function fuller(current: string, next: string): string {
  const incoming = next.trim()
  if (incoming.length > current.trim().length) return incoming
  return current.trim()
}

/** Keep the card with more reviews, then the steadier one. Notes that are not copies are kept. */
export function mergePlan(group: readonly DuplicateCard[]): MergePlan | null {
  if (group.length < 2) return null
  const ranked = [...group].sort((a, b) => b.fsrs.reps - a.fsrs.reps || b.fsrs.stability - a.fsrs.stability)
  const keep = ranked[0]
  if (!keep) return null
  let reading = keep.reading
  let meaning = keep.meaning
  const notes: string[] = []
  for (const card of ranked) {
    reading = fuller(reading, card.reading)
    meaning = fuller(meaning, card.meaning)
    const note = (card.note ?? '').trim()
    if (note && !notes.includes(note)) notes.push(note)
  }
  return {
    keepId: keep.id,
    dropIds: ranked.slice(1).map((card) => card.id),
    reading,
    meaning,
    note: notes.join('\n'),
  }
}

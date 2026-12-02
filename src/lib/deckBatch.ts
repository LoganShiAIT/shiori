export function batchLabel(count: number): string {
  return `已选 ${count} 张`
}

export function batchRemoveConfirm(count: number): string {
  return `确认移出 ${count} 张`
}

export function withBatchId(selected: readonly string[], id: string, on: boolean): string[] {
  const next = new Set(selected)
  if (on) next.add(id)
  else next.delete(id)
  return [...next]
}

export function pruneBatch(selected: readonly string[], visible: readonly string[]): string[] {
  const ok = new Set(visible)
  return selected.filter((id) => ok.has(id))
}

export function batchMoveCards<T extends { id: string; deckId: string; fsrs: unknown }>(
  cards: readonly T[],
  ids: readonly string[],
  deckId: string,
): T[] {
  const chosen = new Set(ids)
  return cards.map((card) => {
    if (!chosen.has(card.id) || card.deckId === deckId) return card
    return { ...card, deckId, fsrs: card.fsrs }
  })
}

export function batchSetSuspended<T extends { id: string; suspended?: boolean }>(
  cards: readonly T[],
  ids: readonly string[],
  suspended: boolean,
): T[] {
  const chosen = new Set(ids)
  return cards.map((card) => (chosen.has(card.id) ? { ...card, suspended } : card))
}

export function batchRemoveCards<T extends { id: string }>(cards: readonly T[], ids: readonly string[]): T[] {
  const chosen = new Set(ids)
  return cards.filter((card) => !chosen.has(card.id))
}

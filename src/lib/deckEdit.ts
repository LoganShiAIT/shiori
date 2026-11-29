import type { KnowledgeCard } from './cards.ts'
import type { Deck } from './db.ts'

export function createDeckRecord(name: string, decks: Deck[], now: Date, id: string = crypto.randomUUID()): Deck | null {
  const trimmed = name.trim()
  if (!trimmed) return null
  if (decks.some((deck) => deck.name === trimmed)) return null
  return { id, name: trimmed, createdAt: now.toISOString() }
}

export function renameDeck(decks: Deck[], id: string, name: string): Deck[] | null {
  const trimmed = name.trim()
  if (!trimmed) return null
  if (decks.some((deck) => deck.id !== id && deck.name === trimmed)) return null
  if (!decks.some((deck) => deck.id === id)) return null
  return decks.map((deck) => (deck.id === id ? { ...deck, name: trimmed } : deck))
}

export function moveCard(card: KnowledgeCard, deckId: string): KnowledgeCard {
  if (card.deckId === deckId) return card
  return { ...card, deckId, fsrs: card.fsrs }
}

export function canRemoveDeck(deckCount: number): boolean {
  return deckCount > 1
}

export function deckRemovePrompt(cardCount: number): string | null {
  if (cardCount <= 0) return null
  return `这会移走这一叠里的 ${cardCount} 张。`
}

export function removeDeck<T extends { id: string }, C extends { deckId: string }>(
  decks: T[],
  cards: C[],
  deckId: string,
): { decks: T[]; cards: C[] } | null {
  if (decks.length <= 1) return null
  if (!decks.some((deck) => deck.id === deckId)) return null
  return {
    decks: decks.filter((deck) => deck.id !== deckId),
    cards: cards.filter((card) => card.deckId !== deckId),
  }
}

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

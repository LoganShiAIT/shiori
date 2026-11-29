import { openDB, type IDBPDatabase } from 'idb'
import { DEFAULT_DECK_ID, DEFAULT_DECK_NAME } from '../data/lexicon.ts'
import type { KnowledgeCard } from './cards.ts'

export type Deck = {
  id: string
  name: string
  createdAt: string
}

type ShioriSchema = {
  decks: {
    key: string
    value: Deck
  }
  cards: {
    key: string
    value: KnowledgeCard
    indexes: { 'by-deck': string }
  }
}

export interface CardStore {
  load(): Promise<{ decks: Deck[]; cards: KnowledgeCard[] }>
  saveDeck(deck: Deck): Promise<void>
  saveCard(card: KnowledgeCard): Promise<void>
  deleteCard(id: string): Promise<void>
}

export function defaultDeck(now = new Date()): Deck {
  return { id: DEFAULT_DECK_ID, name: DEFAULT_DECK_NAME, createdAt: now.toISOString() }
}

export function memoryStore(seed = true): CardStore {
  const decks = new Map<string, Deck>()
  const cards = new Map<string, KnowledgeCard>()
  if (seed) decks.set(DEFAULT_DECK_ID, defaultDeck())
  return {
    async load() {
      return { decks: [...decks.values()], cards: [...cards.values()] }
    },
    async saveDeck(deck) {
      decks.set(deck.id, deck)
    },
    async saveCard(card) {
      cards.set(card.id, card)
    },
    async deleteCard(id) {
      cards.delete(id)
    },
  }
}

async function ensureDeck(db: IDBPDatabase<ShioriSchema>): Promise<void> {
  const tx = db.transaction('decks', 'readwrite')
  const count = await tx.store.count()
  if (count === 0) await tx.store.add(defaultDeck())
  await tx.done
}

export async function openCardStore(): Promise<{ store: CardStore; persistent: boolean }> {
  if (typeof indexedDB === 'undefined') {
    return { store: memoryStore(), persistent: false }
  }
  try {
    const db = await openDB<ShioriSchema>('shiori', 1, {
      upgrade(database) {
        database.createObjectStore('decks', { keyPath: 'id' })
        const cards = database.createObjectStore('cards', { keyPath: 'id' })
        cards.createIndex('by-deck', 'deckId')
      },
    })
    await ensureDeck(db)
    const store: CardStore = {
      async load() {
        const [decks, cards] = await Promise.all([db.getAll('decks'), db.getAll('cards')])
        return { decks, cards }
      },
      async saveDeck(deck) {
        await db.put('decks', deck)
      },
      async saveCard(card) {
        await db.put('cards', card)
      },
      async deleteCard(id) {
        await db.delete('cards', id)
      },
    }
    return { store, persistent: true }
  } catch {
    return { store: memoryStore(), persistent: false }
  }
}

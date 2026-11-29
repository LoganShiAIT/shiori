import { openDB, type IDBPDatabase } from 'idb'
import { DEFAULT_DECK_ID, DEFAULT_DECK_NAME } from '../data/lexicon.ts'
import type { KnowledgeCard } from './cards.ts'
import { DEFAULT_STUDY_MODE, type StudyMode } from './study.ts'

export type Deck = {
  id: string
  name: string
  createdAt: string
}

export type ShioriPrefs = {
  id: 'main'
  studyMode: StudyMode
  lastScriptId: string | null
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
  prefs: {
    key: string
    value: ShioriPrefs
  }
}

export function defaultPrefs(): ShioriPrefs {
  return { id: 'main', studyMode: DEFAULT_STUDY_MODE, lastScriptId: null }
}

export function normalizeStudyMode(value: unknown): StudyMode {
  if (value === 'read' || value === 'gloss' || value === 'context') return value
  return DEFAULT_STUDY_MODE
}

export interface CardStore {
  load(): Promise<{ decks: Deck[]; cards: KnowledgeCard[]; prefs: ShioriPrefs }>
  saveDeck(deck: Deck): Promise<void>
  saveCard(card: KnowledgeCard): Promise<void>
  deleteCard(id: string): Promise<void>
  savePrefs(prefs: ShioriPrefs): Promise<void>
}

export function defaultDeck(now = new Date()): Deck {
  return { id: DEFAULT_DECK_ID, name: DEFAULT_DECK_NAME, createdAt: now.toISOString() }
}

export function memoryStore(seed = true): CardStore {
  const decks = new Map<string, Deck>()
  const cards = new Map<string, KnowledgeCard>()
  let prefs = defaultPrefs()
  if (seed) decks.set(DEFAULT_DECK_ID, defaultDeck())
  return {
    async load() {
      return { decks: [...decks.values()], cards: [...cards.values()], prefs }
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
    async savePrefs(next) {
      prefs = { ...next, id: 'main', studyMode: normalizeStudyMode(next.studyMode) }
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
    const db = await openDB<ShioriSchema>('shiori', 2, {
      upgrade(database, oldVersion) {
        if (oldVersion < 1) {
          database.createObjectStore('decks', { keyPath: 'id' })
          const cards = database.createObjectStore('cards', { keyPath: 'id' })
          cards.createIndex('by-deck', 'deckId')
        }
        if (oldVersion < 2) database.createObjectStore('prefs', { keyPath: 'id' })
      },
    })
    await ensureDeck(db)
    const store: CardStore = {
      async load() {
        const [decks, cards, stored] = await Promise.all([
          db.getAll('decks'),
          db.getAll('cards'),
          db.get('prefs', 'main'),
        ])
        const prefs = stored
          ? { ...defaultPrefs(), ...stored, studyMode: normalizeStudyMode(stored.studyMode) }
          : defaultPrefs()
        return { decks, cards, prefs }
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
      async savePrefs(prefs) {
        await db.put('prefs', { ...prefs, id: 'main', studyMode: normalizeStudyMode(prefs.studyMode) })
      },
    }
    return { store, persistent: true }
  } catch {
    return { store: memoryStore(), persistent: false }
  }
}

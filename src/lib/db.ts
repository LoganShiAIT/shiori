import { openDB, type IDBPDatabase } from 'idb'
import { DEFAULT_DECK_ID, DEFAULT_DECK_NAME } from '../data/lexicon.ts'
import type { KnowledgeCard } from './cards.ts'
import type { StoredSitting } from './deckActions.ts'
import type { StoredScript } from './paste.ts'
import { normalizeFurigana, DEFAULT_FURIGANA, type FuriganaMode } from './furiganaMode.ts'
import { normalizeKnownList } from './known.ts'
import { DEFAULT_STUDY_MODE, type StudyMode } from './study.ts'
import { normalizeUserDictionary, type UserDictEntry } from './userDict.ts'

export type Deck = {
  id: string
  name: string
  createdAt: string
}

export type ShioriPrefs = {
  id: 'main'
  studyMode: StudyMode
  furigana: FuriganaMode
  lastScriptId: string | null
  sitting: StoredSitting | null
  chosenDeckId: string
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
  scripts: {
    key: string
    value: StoredScript
  }
  known: {
    key: string
    value: { id: 'main'; lemmas: string[] }
  }
  userdict: {
    key: string
    value: { id: 'main'; entries: UserDictEntry[] }
  }
}

export function normalizeChosenDeckId(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value : DEFAULT_DECK_ID
}

export function defaultPrefs(): ShioriPrefs {
  return {
    id: 'main',
    studyMode: DEFAULT_STUDY_MODE,
    furigana: DEFAULT_FURIGANA,
    lastScriptId: null,
    sitting: null,
    chosenDeckId: DEFAULT_DECK_ID,
  }
}

function normalizeSitting(value: unknown): StoredSitting | null {
  if (!value || typeof value !== 'object') return null
  const sitting = value as StoredSitting
  if (!sitting.id || (sitting.scope !== 'due' && sitting.scope !== 'all') || !Array.isArray(sitting.entries)) return null
  return { ...sitting, filterKey: sitting.filterKey ?? '', deckId: sitting.deckId ?? 'all' }
}

export function normalizeStudyMode(value: unknown): StudyMode {
  if (value === 'read' || value === 'gloss' || value === 'context' || value === 'listen') return value
  return DEFAULT_STUDY_MODE
}

export interface CardStore {
  load(): Promise<{
    decks: Deck[]
    cards: KnowledgeCard[]
    prefs: ShioriPrefs
    scripts: StoredScript[]
    knownWords: string[]
    userDictionary: UserDictEntry[]
  }>
  saveDeck(deck: Deck): Promise<void>
  deleteDeck(id: string): Promise<void>
  saveCard(card: KnowledgeCard): Promise<void>
  deleteCard(id: string): Promise<void>
  savePrefs(prefs: ShioriPrefs): Promise<void>
  saveScript(script: StoredScript): Promise<void>
  deleteScript(id: string): Promise<void>
  saveKnown(lemmas: readonly string[]): Promise<void>
  saveUserDictionary(entries: readonly UserDictEntry[]): Promise<void>
}

export function defaultDeck(now = new Date()): Deck {
  return { id: DEFAULT_DECK_ID, name: DEFAULT_DECK_NAME, createdAt: now.toISOString() }
}

export function memoryStore(seed = true): CardStore {
  const decks = new Map<string, Deck>()
  const cards = new Map<string, KnowledgeCard>()
  const scripts = new Map<string, StoredScript>()
  let prefs = defaultPrefs()
  let knownWords: string[] = []
  let userDictionary: UserDictEntry[] = []
  if (seed) decks.set(DEFAULT_DECK_ID, defaultDeck())
  return {
    async load() {
      return {
        decks: [...decks.values()],
        cards: [...cards.values()],
        prefs,
        scripts: [...scripts.values()],
        knownWords,
        userDictionary,
      }
    },
    async saveDeck(deck) {
      decks.set(deck.id, deck)
    },
    async deleteDeck(id) {
      decks.delete(id)
    },
    async saveCard(card) {
      cards.set(card.id, card)
    },
    async deleteCard(id) {
      cards.delete(id)
    },
    async savePrefs(next) {
      prefs = {
        ...next,
        id: 'main',
        studyMode: normalizeStudyMode(next.studyMode),
        furigana: normalizeFurigana(next.furigana),
        chosenDeckId: normalizeChosenDeckId(next.chosenDeckId),
      }
    },
    async saveScript(script) {
      scripts.set(script.id, script)
    },
    async deleteScript(id) {
      scripts.delete(id)
    },
    async saveKnown(lemmas) {
      knownWords = normalizeKnownList(lemmas)
    },
    async saveUserDictionary(entries) {
      userDictionary = normalizeUserDictionary(entries)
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
    const db = await openDB<ShioriSchema>('shiori', 5, {
      upgrade(database, oldVersion) {
        if (oldVersion < 1) {
          database.createObjectStore('decks', { keyPath: 'id' })
          const cards = database.createObjectStore('cards', { keyPath: 'id' })
          cards.createIndex('by-deck', 'deckId')
        }
        if (oldVersion < 2) database.createObjectStore('prefs', { keyPath: 'id' })
        if (oldVersion < 3) database.createObjectStore('scripts', { keyPath: 'id' })
        if (oldVersion < 4) database.createObjectStore('known', { keyPath: 'id' })
        if (oldVersion < 5) database.createObjectStore('userdict', { keyPath: 'id' })
      },
    })
    await ensureDeck(db)
    const store: CardStore = {
      async load() {
        const [decks, cards, stored, scripts, known, userdict] = await Promise.all([
          db.getAll('decks'),
          db.getAll('cards'),
          db.get('prefs', 'main'),
          db.getAll('scripts'),
          db.get('known', 'main'),
          db.get('userdict', 'main'),
        ])
        const prefs = stored
          ? {
              ...defaultPrefs(),
              ...stored,
              studyMode: normalizeStudyMode(stored.studyMode),
              furigana: normalizeFurigana(stored.furigana),
              sitting: normalizeSitting(stored.sitting),
              chosenDeckId: normalizeChosenDeckId(stored.chosenDeckId),
            }
          : defaultPrefs()
        return {
          decks,
          cards,
          prefs,
          scripts,
          knownWords: normalizeKnownList(known?.lemmas),
          userDictionary: normalizeUserDictionary(userdict?.entries),
        }
      },
      async saveDeck(deck) {
        await db.put('decks', deck)
      },
      async deleteDeck(id) {
        await db.delete('decks', id)
      },
      async saveCard(card) {
        await db.put('cards', card)
      },
      async deleteCard(id) {
        await db.delete('cards', id)
      },
      async savePrefs(prefs) {
        await db.put('prefs', {
          ...prefs,
          id: 'main',
          studyMode: normalizeStudyMode(prefs.studyMode),
          furigana: normalizeFurigana(prefs.furigana),
          chosenDeckId: normalizeChosenDeckId(prefs.chosenDeckId),
        })
      },
      async saveScript(script) {
        await db.put('scripts', script)
      },
      async deleteScript(id) {
        await db.delete('scripts', id)
      },
      async saveKnown(lemmas) {
        await db.put('known', { id: 'main', lemmas: normalizeKnownList(lemmas) })
      },
      async saveUserDictionary(entries) {
        await db.put('userdict', { id: 'main', entries: normalizeUserDictionary(entries) })
      },
    }
    return { store, persistent: true }
  } catch {
    return { store: memoryStore(), persistent: false }
  }
}

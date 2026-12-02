import type { KnowledgeCard } from './cards.ts'
import { normalizeKnownList } from './known.ts'
import { mergeUserDictionary, normalizeUserDictionary, type UserDictEntry } from './userDict.ts'
import type { StoredFsrs } from './schedule.ts'
import type { Deck, ShioriPrefs } from './db.ts'
import type { StoredScript } from './paste.ts'

export type ShioriBackup = {
  version: 1
  exportedAt: string
  decks: Deck[]
  cards: KnowledgeCard[]
  scripts: StoredScript[]
  prefs: ShioriPrefs
  knownWords: string[]
  userDictionary: UserDictEntry[]
}

export type LibrarySnapshot = {
  decks: Deck[]
  cards: KnowledgeCard[]
  scripts: StoredScript[]
  prefs: ShioriPrefs
  knownWords: string[]
  userDictionary?: UserDictEntry[]
}

export function exportBackup(snapshot: LibrarySnapshot, now: Date): ShioriBackup {
  return {
    version: 1,
    exportedAt: now.toISOString(),
    decks: snapshot.decks,
    cards: snapshot.cards,
    scripts: snapshot.scripts,
    prefs: snapshot.prefs,
    knownWords: normalizeKnownList(snapshot.knownWords),
    userDictionary: normalizeUserDictionary(snapshot.userDictionary),
  }
}

export function parseBackup(text: string): { ok: true; backup: ShioriBackup } | { ok: false; message: string } {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, message: '没有读到备份。' }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, message: '这份备份不是 JSON。' }
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, message: '这份备份读不出来。' }
  const record = parsed as Partial<ShioriBackup>
  if (!Array.isArray(record.decks) || !Array.isArray(record.cards)) {
    return { ok: false, message: '这份备份读不出来。' }
  }
  return {
    ok: true,
    backup: {
      version: 1,
      exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
      decks: record.decks,
      cards: record.cards,
      scripts: Array.isArray(record.scripts) ? record.scripts : [],
      prefs: record.prefs ?? ({} as ShioriPrefs),
      knownWords: normalizeKnownList(record.knownWords),
      userDictionary: normalizeUserDictionary(record.userDictionary),
    },
  }
}

function fsrsRank(fsrs: StoredFsrs | undefined): number {
  if (!fsrs) return 0
  const reviewed = fsrs.last_review ? Date.parse(fsrs.last_review) : 0
  return fsrs.reps * 1e15 + (Number.isFinite(reviewed) ? reviewed : 0)
}

function keepText(local: string | undefined, incoming: string | undefined, localWins: boolean): string | undefined {
  const here = local?.trim() ?? ''
  const there = incoming?.trim() ?? ''
  if (localWins) return here || there || undefined
  return there || here || undefined
}

export function mergeBackup(current: LibrarySnapshot, incoming: ShioriBackup): LibrarySnapshot {
  const decks = [...current.decks]
  const deckIdFor = new Map<string, string>()
  for (const deck of incoming.decks) {
    const found = decks.find((item) => item.name === deck.name)
    if (found) {
      deckIdFor.set(deck.id, found.id)
      continue
    }
    const id = decks.some((item) => item.id === deck.id) ? crypto.randomUUID() : deck.id
    decks.push({ ...deck, id })
    deckIdFor.set(deck.id, id)
  }

  const cards = [...current.cards]
  for (const card of incoming.cards) {
    const deckId = deckIdFor.get(card.deckId) ?? card.deckId
    const deckName = incoming.decks.find((item) => item.id === card.deckId)?.name
    const localDeckId = deckName ? (decks.find((item) => item.name === deckName)?.id ?? deckId) : deckId
    const existing = cards.find((item) => item.deckId === localDeckId && item.lemma === card.lemma && item.kind === card.kind)
    if (!existing) {
      const id = cards.some((item) => item.id === card.id) ? crypto.randomUUID() : card.id
      cards.push({ ...card, id, deckId: localDeckId })
      continue
    }
    const localWins = fsrsRank(existing.fsrs) >= fsrsRank(card.fsrs)
    const examples = [...(existing.examples ?? [])]
    for (const example of card.examples ?? []) {
      if (!examples.some((item) => item.sentence === example.sentence)) examples.push(example)
    }
    const index = cards.indexOf(existing)
    cards[index] = {
      ...existing,
      fsrs: localWins ? existing.fsrs : card.fsrs,
      meaning: keepText(existing.meaning, card.meaning, localWins) ?? existing.meaning,
      reading: keepText(existing.reading, card.reading, localWins) ?? existing.reading,
      note: keepText(existing.note, card.note, localWins),
      examples: examples.length > 0 ? examples : existing.examples,
    }
  }

  const scripts = [...current.scripts]
  for (const script of incoming.scripts) {
    if (scripts.some((item) => item.id === script.id || item.sourceText === script.sourceText)) continue
    scripts.push(script)
  }

  const chosen = incoming.prefs?.chosenDeckId
  const chosenDeckId = typeof chosen === 'string' && chosen.trim() ? chosen.trim() : current.prefs.chosenDeckId
  return {
    decks,
    cards,
    scripts,
    prefs: { ...current.prefs, chosenDeckId },
    knownWords: normalizeKnownList([...(current.knownWords ?? []), ...(incoming.knownWords ?? [])]),
    userDictionary: mergeUserDictionary(current.userDictionary ?? [], incoming.userDictionary ?? []),
  }
}

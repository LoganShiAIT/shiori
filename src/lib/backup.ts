import type { KnowledgeCard } from './cards.ts'
import { normalizeKnownList } from './known.ts'
import { mergeUserDictionary, normalizeUserDictionary, type UserDictEntry } from './userDict.ts'
import type { StoredFsrs } from './schedule.ts'
import type { Deck, ShioriPrefs } from './db.ts'
import { PASTE_TITLE, type StoredScript } from './paste.ts'
import { mergeMarks, normalizeMarks, type MarkBook } from './reading.ts'
import { mergeLastSentences, mergePins, normalizeLastSentences, normalizePins } from './manuscriptPlace.ts'
import { inferToday, mergeToday, normalizeToday, type TodayLog } from './today.ts'
import { mergeCharacterVoices, normalizeCharacterVoices, type CharacterVoices } from './characterVoices.ts'
import { mergeStudyNotes, normalizeStudyNotes, type StudyNotes } from './studyJournal.ts'

export type ShioriBackup = {
  version: 1
  exportedAt: string
  decks: Deck[]
  cards: KnowledgeCard[]
  scripts: StoredScript[]
  prefs: ShioriPrefs
  knownWords: string[]
  userDictionary: UserDictEntry[]
  marks: MarkBook
  pins: string[]
  lastSentences: Record<string, number>
  today: TodayLog
  characterVoices: CharacterVoices
  studyNotes: StudyNotes
}

export type LibrarySnapshot = {
  decks: Deck[]
  cards: KnowledgeCard[]
  scripts: StoredScript[]
  prefs: ShioriPrefs
  knownWords: string[]
  userDictionary?: UserDictEntry[]
  marks?: MarkBook
  pins?: string[]
  lastSentences?: Record<string, number>
  today?: TodayLog
  characterVoices?: CharacterVoices
  studyNotes?: StudyNotes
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
    marks: normalizeMarks(snapshot.marks),
    pins: normalizePins(snapshot.pins),
    lastSentences: normalizeLastSentences(snapshot.lastSentences),
    today: snapshot.today ? normalizeToday(snapshot.today, now) : inferToday(snapshot.cards, now),
    characterVoices: normalizeCharacterVoices(snapshot.characterVoices),
    studyNotes: normalizeStudyNotes(snapshot.studyNotes),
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
      marks: normalizeMarks(record.marks),
      pins: normalizePins(record.pins),
      lastSentences: normalizeLastSentences(record.lastSentences),
      today: record.today ? normalizeToday(record.today, new Date()) : inferToday(record.cards, new Date()),
      characterVoices: normalizeCharacterVoices(record.characterVoices),
      studyNotes: normalizeStudyNotes(record.studyNotes),
    },
  }
}

/** One quiet line. Zero counts stay off the line. */
export function backupReadSummary(backup: Pick<ShioriBackup, 'cards' | 'scripts' | 'knownWords' | 'userDictionary' | 'marks'>): string {
  const parts: string[] = []
  if (backup.cards.length > 0) parts.push(`${backup.cards.length} 张卡`)
  if (backup.scripts.length > 0) parts.push(`${backup.scripts.length} 篇原稿`)
  const marks = Object.values(backup.marks).reduce((sum, mark) => sum + mark.lines.length, 0)
  if (marks > 0) parts.push(`${marks} 处书签`)
  if (backup.knownWords.length > 0) parts.push(`${backup.knownWords.length} 条熟词`)
  if (backup.userDictionary.length > 0) parts.push(`${backup.userDictionary.length} 条词典`)
  return parts.length > 0 ? `已读入：${parts.join(' · ')}` : '已读入备份。'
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
    const existing = scripts.find((item) => item.id === script.id || item.sourceText === script.sourceText)
    if (!existing) {
      scripts.push(script)
      continue
    }
    const named = script.title.trim()
    if (!named || named === PASTE_TITLE || named === existing.title) continue
    const index = scripts.indexOf(existing)
    scripts[index] = { ...existing, title: named, titleZh: script.titleZh.trim() || named }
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
    marks: mergeMarks(current.marks, incoming.marks),
    pins: mergePins(current.pins ?? [], incoming.pins ?? []),
    lastSentences: mergeLastSentences(current.lastSentences, incoming.lastSentences),
    today: mergeToday(current.today, incoming.today, new Date()),
    characterVoices: mergeCharacterVoices(current.characterVoices, incoming.characterVoices),
    studyNotes: mergeStudyNotes(current.studyNotes, incoming.studyNotes),
  }
}

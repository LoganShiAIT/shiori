import { describe, expect, it } from 'vitest'
import { State } from 'ts-fsrs'
import { createKnowledgeCard, draftWordCard } from './cards.ts'
import { memoryStore } from './db.ts'
import { moveCard } from './deckEdit.ts'
import { withKnown } from './known.ts'
import type { AnalyzedToken } from './tokens.ts'
import {
  KNOWN_EMPTY,
  cardsInDeckView,
  deckCountLine,
  deckSourceNames,
  knownWordsLabel,
  masteredCardCount,
  listedKnown,
  matchesDeckStatus,
  sortDeckCards,
} from './deckFilter.ts'

const now = new Date('2026-04-01T00:00:00.000Z')
const later = '2026-05-01T00:00:00.000Z'

const token: AnalyzedToken = {
  surface: '窓',
  lemma: '窓',
  reading: 'まど',
  pos: '名詞',
  posDetail: '一般',
  conjugatedType: '*',
  conjugatedForm: '*',
  segments: [{ text: '窓' }],
  clickable: true,
}

function card(lemma: string, source: string, fsrs: { state: number; stability: number; scheduled_days: number; due: string }, suspended = false) {
  const made = createKnowledgeCard(
    draftWordCard({ tokens: [{ ...token, surface: lemma, lemma }], index: 0, sentence: `${lemma}。`, scriptTitle: source, deckId: 'shiori' }),
    now,
    `card-${lemma}`,
  )
  return { ...made, suspended, scriptTitle: source, fsrs: { ...made.fsrs, ...fsrs } }
}

describe('deck filters', () => {
  const fresh = card('窓', '図工室の窓', { state: State.New, stability: 0, scheduled_days: 0, due: now.toISOString() })
  const learning = card('空', '図工室の窓', { state: State.Learning, stability: 1, scheduled_days: 0, due: later })
  const young = card('雲', '終電のホーム', { state: State.Review, stability: 4, scheduled_days: 3, due: later })
  const settled = card('手紙', '終電のホーム', { state: State.Review, stability: 21, scheduled_days: 21, due: later })
  const held = card('傘', '図工室の窓', { state: State.Review, stability: 30, scheduled_days: 30, due: now.toISOString() }, true)
  const cards = [fresh, learning, young, settled, held]

  it('separates due, new, learning, mastered, and shelved cards', () => {
    expect(matchesDeckStatus(fresh, 'new', now)).toBe(true)
    expect(matchesDeckStatus(fresh, 'due', now)).toBe(true)
    expect(matchesDeckStatus(fresh, 'learning', now)).toBe(false)
    expect(matchesDeckStatus(learning, 'learning', now)).toBe(true)
    expect(matchesDeckStatus(young, 'learning', now)).toBe(true)
    expect(matchesDeckStatus(young, 'mastered', now)).toBe(false)
    expect(matchesDeckStatus(settled, 'mastered', now)).toBe(true)
    expect(matchesDeckStatus(settled, 'learning', now)).toBe(false)
    expect(matchesDeckStatus(held, 'suspended', now)).toBe(true)
    expect(matchesDeckStatus(held, 'mastered', now)).toBe(false)
    expect(matchesDeckStatus(held, 'due', now)).toBe(false)
    expect(cardsInDeckView(cards, 'shiori', '', 'due', null, now, (item) => item.scriptTitle).map((item) => item.lemma)).toEqual(['窓'])
    expect(cardsInDeckView(cards, 'shiori', '手', 'mastered', null, now, (item) => item.scriptTitle).map((item) => item.lemma)).toEqual(['手紙'])
  })

  it('combines a source with a status', () => {
    expect(deckSourceNames(['図工室の窓', '', '終電のホーム', '図工室の窓'])).toEqual(['図工室の窓', '終電のホーム'])
    expect(deckSourceNames(['図工室の窓'])).toEqual(['図工室の窓'])
    const art = cardsInDeckView(cards, 'shiori', '', 'learning', '図工室の窓', now, (item) => item.scriptTitle)
    expect(art.map((item) => item.lemma)).toEqual(['空'])
    const home = cardsInDeckView(cards, 'shiori', '', 'all', '終電のホーム', now, (item) => item.scriptTitle)
    expect(home.map((item) => item.lemma)).toEqual(['雲', '手紙'])
    expect(cardsInDeckView(cards, 'shiori', '傘', 'suspended', '図工室の窓', now, (item) => item.scriptTitle)).toHaveLength(1)
    expect(cardsInDeckView(cards, 'other', '', 'all', null, now, (item) => item.scriptTitle)).toEqual([])
  })
})

describe('moving a card', () => {
  it('keeps the FSRS state and the created time', () => {
    const made = card('窓', '図工室の窓', { state: State.Review, stability: 21, scheduled_days: 30, due: later })
    const moved = moveCard(made, 'trip')
    expect(moved.deckId).toBe('trip')
    expect(moved.id).toBe(made.id)
    expect(moved.createdAt).toBe(made.createdAt)
    expect(moved.fsrs).toBe(made.fsrs)
    expect(moved.fsrs).toEqual(made.fsrs)
    expect(moveCard(moved, 'trip')).toBe(moved)
  })
})

describe('mastered count', () => {
  it('counts settled cards the same way as the 已掌握 filter, and stays quiet at zero', () => {
    const fresh = card('窓', '図工室の窓', { state: State.New, stability: 0, scheduled_days: 0, due: now.toISOString() })
    const mastered = card('空', '図工室の窓', { state: State.Review, stability: 21, scheduled_days: 21, due: later })
    const shelved = { ...card('雨', '図工室の窓', { state: State.Review, stability: 30, scheduled_days: 30, due: later }), suspended: true }
    const cards = [fresh, mastered, shelved]
    expect(masteredCardCount(cards, 'shiori')).toBe(1)
    expect(deckCountLine(3, 1, 0)).toBe('3 张 · 1 张到期')
    expect(deckCountLine(3, 1, 1)).toBe('3 张 · 1 张到期 · 1 张已掌握')
    expect(deckCountLine(2, 0, 1)).toBe('2 张 · 1 张已掌握')
  })
})

describe('deck sort', () => {
  function row(id: string, createdAt: string, fsrs: { state: number; stability: number; lapses: number; reps: number; due: string }) {
    return { id, createdAt, fsrs }
  }

  it('orders by due, by newest, and puts forgettable cards ahead of new ones', () => {
    const fresh = row('new', '2026-04-03T00:00:00.000Z', { state: State.New, stability: 0, lapses: 0, reps: 0, due: '2026-04-03T00:00:00.000Z' })
    const forgotten = row('slip', '2026-03-01T00:00:00.000Z', { state: State.Review, stability: 1.4, lapses: 3, reps: 5, due: '2026-04-02T00:00:00.000Z' })
    const shaky = row('young', '2026-03-02T00:00:00.000Z', { state: State.Review, stability: 4, lapses: 1, reps: 3, due: '2026-04-08T00:00:00.000Z' })
    const settled = row('firm', '2026-02-01T00:00:00.000Z', { state: State.Review, stability: 30, lapses: 0, reps: 12, due: '2026-05-01T00:00:00.000Z' })
    const list = [settled, fresh, shaky, forgotten]
    expect(sortDeckCards(list, 'due').map((item) => item.id)).toEqual(['slip', 'new', 'young', 'firm'])
    expect(sortDeckCards(list, 'added').map((item) => item.id)).toEqual(['new', 'young', 'slip', 'firm'])
    expect(sortDeckCards(list, 'fragile').map((item) => item.id)).toEqual(['slip', 'young', 'new', 'firm'])
  })
})

describe('known word shelf', () => {
  it('lists manual marks, filters them, and drops one from the store', async () => {
    expect(knownWordsLabel(0)).toBe('已熟词（0）')
    expect(knownWordsLabel(2)).toBe('已熟词（2）')
    expect(KNOWN_EMPTY).toBe('还没有手动标熟的词。')
    expect(listedKnown(['窓', '雲'], '')).toEqual(['窓', '雲'])
    expect(listedKnown(['窓', '雲'], '雲')).toEqual(['雲'])
    expect(listedKnown(['窓'], '空')).toEqual([])
    const store = memoryStore()
    await store.saveKnown(['窓', '雲'])
    await store.saveKnown(withKnown((await store.load()).knownWords, '窓', false))
    expect((await store.load()).knownWords).toEqual(['雲'])
  })
})

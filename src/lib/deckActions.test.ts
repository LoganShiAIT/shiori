import { describe, expect, it } from 'vitest'
import { applyGrade, createKnowledgeCard, draftWordCard, type KnowledgeCard } from './cards.ts'
import { applyUndo, isContentWord, isMarkedInDeck, planBatch, savedLemmas } from './deckActions.ts'
import { memoryStore } from './db.ts'
import type { AnalyzedToken } from './tokens.ts'

function token(partial: Partial<AnalyzedToken> & Pick<AnalyzedToken, 'surface' | 'lemma' | 'pos'>): AnalyzedToken {
  return {
    reading: partial.reading ?? partial.lemma,
    posDetail: partial.posDetail ?? '一般',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: [{ text: partial.surface }],
    clickable: partial.clickable ?? true,
    ...partial,
  }
}

const hoshuu = token({ surface: '補習', lemma: '補習', reading: 'ほしゅう', pos: '名詞' })
const particle = token({ surface: 'は', lemma: 'は', reading: 'は', pos: '助詞' })
const sora = token({ surface: '空', lemma: '空', reading: 'そら', pos: '名詞' })

function wordCard(lemma: string, sentence: string): KnowledgeCard {
  return createKnowledgeCard(
    draftWordCard({
      tokens: [token({ surface: lemma, lemma, pos: '名詞', reading: 'よみ' })],
      index: 0,
      sentence,
      deckId: 'shiori',
    }),
    new Date('2026-04-01T00:00:00.000Z'),
    `card-${lemma}`,
  )
}

describe('mode preference', () => {
  it('restores the last study mode without touching cards', async () => {
    const store = memoryStore()
    const before = await store.load()
    expect(before.prefs.studyMode).toBe('read')
    const card = wordCard('補習', '今日の補習。')
    await store.saveCard(card)
    await store.savePrefs({ id: 'main', studyMode: 'context', lastScriptId: 'bus-stop' })
    const after = await store.load()
    expect(after.prefs.studyMode).toBe('context')
    expect(after.prefs.lastScriptId).toBe('bus-stop')
    expect(after.cards).toHaveLength(1)
    expect(after.cards[0]?.fsrs).toEqual(card.fsrs)
    expect(after.cards[0]?.mode).toBe('read')
  })
})

describe('already in the deck', () => {
  it('marks a lemma that is already saved and ignores other decks', () => {
    const saved = savedLemmas([wordCard('補習', '今日の補習。')], 'shiori')
    expect(isMarkedInDeck(saved, '補習')).toBe(true)
    expect(isMarkedInDeck(saved, '空')).toBe(false)
    expect(isMarkedInDeck(savedLemmas([wordCard('補習', '今日の補習。')], 'other'), '補習')).toBe(false)
  })
})

describe('planBatch', () => {
  it('skips particles, duplicates, and words already saved', () => {
    const existing = wordCard('補習', '今日の補習。')
    const drafts = planBatch(
      [
        {
          tokens: [hoshuu, particle, sora, sora],
          sentence: '空は青い。今日の補習。',
          scriptTitle: '図工室の窓',
        },
      ],
      [existing],
      'shiori',
    )
    expect(drafts.map((draft) => draft.lemma)).toEqual(['空'])
    expect(isContentWord(particle)).toBe(false)
    expect(drafts).toHaveLength(1)
  })
})

describe('applyUndo', () => {
  it('puts the previous schedule back on that card only', () => {
    const now = new Date('2026-04-01T00:00:00.000Z')
    const before = wordCard('補習', '今日の補習。')
    const other = wordCard('空', '空が欲しい。')
    const after = applyGrade(before, 'good', now)
    expect(after.fsrs.reps).toBe(1)
    const restored = applyUndo([after, other], { before, grade: 'good' })
    expect(restored[0]?.fsrs).toEqual(before.fsrs)
    expect(restored[0]?.fsrs.reps).toBe(0)
    expect(restored[1]).toBe(other)
  })
})

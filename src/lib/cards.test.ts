import { describe, expect, it } from 'vitest'
import {
  applyCardEdits,
  applyGrade,
  cardEditDraft,
  createKnowledgeCard,
  draftSentenceCard,
  draftWordCard,
  isSameCard,
  reviewBackNote,
  type CardDraft,
} from './cards.ts'
import { memoryStore } from './db.ts'
import type { AnalyzedToken } from './tokens.ts'

const hoshuu: AnalyzedToken = {
  surface: '補習',
  lemma: '補習',
  reading: 'ほしゅう',
  pos: '名詞',
  posDetail: 'サ変接続',
  conjugatedType: '*',
  conjugatedForm: '*',
  segments: [{ text: '補習', ruby: 'ほしゅう' }],
  clickable: true,
}

const sentence = '今日の補習、サボるつもりだった。'

function draft(): CardDraft {
  return draftWordCard({
    tokens: [hoshuu],
    index: 0,
    sentence,
    speaker: '透',
    scriptTitle: '図工室の窓',
    deckId: 'shiori',
  })
}

describe('draftWordCard', () => {
  it('builds a word card from the dictionary form', () => {
    const card = draft()
    expect(card.kind).toBe('word')
    expect(card.lemma).toBe('補習')
    expect(card.reading).toBe('ほしゅう')
    expect(card.meaning).toContain('补习')
    expect(card.sentence).toBe(sentence)
    expect(card.explanation).toContain('课外补习')
    expect(card.speaker).toBe('透')
  })
})

describe('unknown words', () => {
  it('keeps a reading and a sentence-based note', () => {
    const token: AnalyzedToken = {
      surface: '銀河',
      lemma: '銀河',
      reading: 'ぎんが',
      pos: '名詞',
      posDetail: '一般',
      conjugatedType: '*',
      conjugatedForm: '*',
      segments: [{ text: '銀河', ruby: 'ぎんが' }],
      clickable: true,
    }
    const card = draftWordCard({
      tokens: [token],
      index: 0,
      sentence: '銀河が見える。',
      deckId: 'shiori',
    })
    expect(card.meaning).toContain('ぎんが')
    expect(card.meaning).not.toContain('词表未收录')
    expect(card.explanation).toContain('名词')
    expect(card.explanation).toContain('ぎんが')
    expect(card.surface).toBe('銀河')
  })
})

describe('draftSentenceCard', () => {
  it('keeps the sentence and a gloss list', () => {
    const card = draftSentenceCard({
      tokens: [hoshuu],
      sentence,
      deckId: 'shiori',
      scriptTitle: '図工室の窓',
    })
    expect(card.kind).toBe('sentence')
    expect(card.lemma).toBe(sentence)
    expect(card.meaning).toContain('補習')
    expect(card.reading).toContain('ほしゅう')
  })
})

describe('createKnowledgeCard', () => {
  const now = new Date('2026-04-01T00:00:00.000Z')

  it('starts as a new FSRS card due immediately', () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    expect(card.id).toBe('card-1')
    expect(card.createdAt).toBe(now.toISOString())
    expect(card.fsrs.reps).toBe(0)
    expect(card.fsrs.lapses).toBe(0)
    expect(card.fsrs.state).toBe(0)
    expect(new Date(card.fsrs.due).getTime()).toBeLessThanOrEqual(now.getTime())
  })

  it('treats the same lemma and sentence in one deck as the same card', () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    expect(isSameCard(card, draft())).toBe(true)
    expect(isSameCard(card, { ...draft(), deckId: 'other' })).toBe(false)
    expect(isSameCard(card, { ...draft(), kind: 'sentence' })).toBe(false)
  })

  it('records a grade onto the card', () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    const next = applyGrade(card, 'good', now)
    expect(next.id).toBe(card.id)
    expect(next.fsrs.reps).toBe(1)
    expect(new Date(next.fsrs.due).getTime()).toBeGreaterThan(now.getTime())
    expect(card.fsrs.reps).toBe(0)
  })
})

describe('card edits', () => {
  const now = new Date('2026-04-01T00:00:00.000Z')

  it('saves reading, gloss, and a note without touching the schedule', async () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    const saved = applyCardEdits(card, { reading: 'ほしゅう', meaning: '课外补习', note: '学校里的说法' })
    expect(saved.reading).toBe('ほしゅう')
    expect(saved.meaning).toBe('课外补习')
    expect(saved.note).toBe('学校里的说法')
    expect(saved.fsrs).toBe(card.fsrs)
    expect(reviewBackNote(saved, true)).toBe('学校里的说法')
    expect(reviewBackNote(saved, false)).toBeNull()
    expect(reviewBackNote(card, true)).toBeNull()
    const store = memoryStore()
    await store.saveCard(saved)
    const loaded = await store.load()
    expect(loaded.cards[0]?.note).toBe('学校里的说法')
    expect(loaded.cards[0]?.meaning).toBe('课外补习')
    expect(loaded.cards[0]?.fsrs).toEqual(card.fsrs)
  })

  it('cancel keeps the card as it was', () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    const draftEdits = cardEditDraft(card)
    const touched = { ...draftEdits, meaning: '临时改动', note: '不保存' }
    expect(touched.meaning).not.toBe(card.meaning)
    expect(cardEditDraft(card)).toEqual({ reading: card.reading, meaning: card.meaning, note: '' })
    expect(card.note).toBeUndefined()
  })
})

import { describe, expect, it } from 'vitest'
import { createKnowledgeCard, draftWordCard } from './cards.ts'
import { createDeckRecord, moveCard, renameDeck } from './deckEdit.ts'
import { defaultDeck } from './db.ts'
import type { AnalyzedToken } from './tokens.ts'

const token: AnalyzedToken = {
  surface: '手紙',
  lemma: '手紙',
  reading: 'てがみ',
  pos: '名詞',
  posDetail: '一般',
  conjugatedType: '*',
  conjugatedForm: '*',
  segments: [{ text: '手紙' }],
  clickable: true,
}

describe('decks', () => {
  const now = new Date('2026-04-02T00:00:00.000Z')

  it('creates a named deck, renames it, and moves a card without touching the schedule', () => {
    const home = defaultDeck(now)
    const created = createDeckRecord('旅行', [home], now, 'trip')
    expect(created?.name).toBe('旅行')
    expect(createDeckRecord('  ', [home], now)).toBeNull()
    expect(createDeckRecord('书签', [home], now)).toBeNull()
    const renamed = renameDeck([home, created!], 'trip', '旅途')
    expect(renamed?.find((deck) => deck.id === 'trip')?.name).toBe('旅途')
    const card = createKnowledgeCard(
      draftWordCard({ tokens: [token], index: 0, sentence: '手紙を書いた。', deckId: home.id }),
      now,
      'card-1',
    )
    const moved = moveCard(card, 'trip')
    expect(moved.deckId).toBe('trip')
    expect(moved.fsrs).toBe(card.fsrs)
    expect(moved.lemma).toBe('手紙')
  })
})

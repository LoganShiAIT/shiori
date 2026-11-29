import { describe, expect, it } from 'vitest'
import { createKnowledgeCard, draftWordCard } from './cards.ts'
import { canRemoveDeck, createDeckRecord, deckRemovePrompt, moveCard, removeDeck, renameDeck } from './deckEdit.ts'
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
    const cards = [{ deckId: home.id, lemma: '傘' }]
    expect(cards.filter((card) => card.deckId === created?.id)).toEqual([])
    const named = renameDeck([home, created!], home.id, '手边')
    expect(named?.find((deck) => deck.id === home.id)?.name).toBe('手边')
    expect(cards.filter((card) => card.deckId === home.id).map((card) => card.lemma)).toEqual(['傘'])
    expect(cards.filter((card) => card.deckId === 'trip')).toEqual([])
  })

  it('will not open a review of an empty deck, and will not remove the last deck', () => {
    expect(deckRemovePrompt(0)).toBeNull()
    expect(deckRemovePrompt(3)).toBe('这会移走这一叠里的 3 张。')
    expect(canRemoveDeck(1)).toBe(false)
    expect(canRemoveDeck(2)).toBe(true)
    const home = defaultDeck(now)
    const trip = createDeckRecord('旅行', [home], now, 'trip')!
    expect(removeDeck([home], [], home.id)).toBeNull()
    const removed = removeDeck([home, trip], [{ deckId: home.id }, { deckId: trip.id }], trip.id)
    expect(removed?.decks.map((deck) => deck.id)).toEqual([home.id])
    expect(removed?.cards).toEqual([{ deckId: home.id }])
  })
})

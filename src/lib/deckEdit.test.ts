import { describe, expect, it } from 'vitest'
import { createKnowledgeCard, draftWordCard } from './cards.ts'
import {
  addDeckId,
  savedDeckAction,
  canRemoveDeck,
  cardMovePrompt,
  createDeckRecord,
  deckPageMode,
  showDeckEmptyLine,
  deckRemovePrompt,
  moveCard,
  moveTargets,
  removeDeck,
  renameDeck,
} from './deckEdit.ts'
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
    const after = [moved]
    expect(after.filter((item) => item.deckId === home.id)).toEqual([])
    expect(after.filter((item) => item.deckId === 'trip')).toEqual([moved])
    const cards = [{ deckId: home.id, lemma: '傘' }]
    expect(cards.filter((card) => card.deckId === created?.id)).toEqual([])
    const named = renameDeck([home, created!], home.id, '手边')
    expect(named?.find((deck) => deck.id === home.id)?.name).toBe('手边')
    expect(cards.filter((card) => card.deckId === home.id).map((card) => card.lemma)).toEqual(['傘'])
    expect(cards.filter((card) => card.deckId === 'trip')).toEqual([])
    expect(deckPageMode(0)).toBe('empty')
    expect(deckPageMode(1)).toBe('decks')
    expect(showDeckEmptyLine(0, 0)).toBe(false)
    expect(showDeckEmptyLine(2, 0)).toBe(true)
    expect(addDeckId('trip', [home, created!])).toBe('trip')
    expect(addDeckId('missing', [home, created!])).toBe(home.id)
    const next = addDeckId('trip', [home, created!])
    const first = createKnowledgeCard(
      draftWordCard({ tokens: [token], index: 0, sentence: '手紙を書いた。', deckId: next }),
      now,
      'card-next',
    )
    expect(first.deckId).toBe('trip')
    expect(first.fsrs).not.toBe(card.fsrs)
    expect(moveCard(first, home.id).fsrs).toBe(first.fsrs)
    expect(savedDeckAction(undefined, 'trip')).toBe('choose')
    expect(savedDeckAction('trip', 'trip')).toBe('choose')
    expect(savedDeckAction('trip', 'home')).toBe('move')
    const night = createDeckRecord('夜读', [home, created!], now, 'night')!
    expect(moveTargets(home.id, [home, created!, night]).map((deck) => deck.name)).toEqual(['旅行', '夜读'])
  })

  it('will not open a review of an empty deck, and will not remove the last deck', () => {
    expect(deckRemovePrompt('旅行', 0)).toBe('这会移走「旅行」。里面还没有卡片。')
    expect(deckRemovePrompt('手边', 1)).toBe('这会移走「手边」。里面的 1 张和复习进度也一起走。')
    expect(cardMovePrompt('傘', '旅行')).toBe('这会把「傘」移到「旅行」。复习进度留着。')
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

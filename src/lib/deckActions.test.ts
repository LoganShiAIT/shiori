import { describe, expect, it } from 'vitest'
import { applyGrade, createKnowledgeCard, draftWordCard, type KnowledgeCard } from './cards.ts'
import { deckDueLabel, dueTodayCount, isSchedulableDue } from './interval.ts'
import {
  applyUndo,
  dueHint,
  glossPrimaryLabel,
  batchLabel,
  contentSpots,
  isContentWord,
  moveSelection,
  readerKeyAction,
  isMarkedInDeck,
  planBatch,
  READER_HINT,
  canUndo,
  cardsInView,
  liveUndoStack,
  deckRowFinding,
  matchesDeckQuery,
  searchMissLabel,
  readerHref,
  readerJumpFor,
  returnToScriptHref,
  reviewCountdown,
  walkAllSlice,
  cardsForSource,
  dueReviewHref,
  reviewDeckChoices,
  reviewDeckLabel,
  cardsInReview,
  reviewHref,
  sourceTitles,
  sameSitting,
  undoInView,
  savedLemmas,
} from './deckActions.ts'
import { defaultPrefs, memoryStore } from './db.ts'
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
    await store.savePrefs({ ...defaultPrefs(), studyMode: 'context', lastScriptId: 'bus-stop' })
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

  it('moves across content words and skips particles', () => {
    const spots = contentSpots([{ tokens: [hoshuu, particle, sora] }, { tokens: [hoshuu] }])
    expect(spots).toEqual([
      { line: 0, token: 0 },
      { line: 0, token: 2 },
      { line: 1, token: 0 },
    ])
    expect(moveSelection(spots, null, 1)).toEqual({ line: 0, token: 0 })
    expect(moveSelection(spots, { line: 0, token: 0 }, 1)).toEqual({ line: 0, token: 2 })
    expect(moveSelection(spots, { line: 0, token: 2 }, -1)).toEqual({ line: 0, token: 0 })
    expect(moveSelection(spots, { line: 0, token: 0 }, -1)).toEqual({ line: 0, token: 0 })
    expect(readerKeyAction('ArrowRight', false)).toBe('next')
    expect(readerKeyAction('j', true)).toBe('prev')
    expect(readerKeyAction('k', false)).toBe('next')
    expect(readerKeyAction('K', false)).toBe('known')
    expect(readerKeyAction('Enter', false)).toBe('add')
    expect(readerKeyAction('Enter', true)).toBe('none')
    expect(readerKeyAction('Escape', false)).toBe('clear')
    expect(READER_HINT).toBe('← → 选词 · Enter 加入 · K 已熟 · Esc 取消')
  })

  it('counts only new content words and does nothing when they are already saved', () => {
    const existing = wordCard('補習', '今日の補習。')
    const unknown = token({ surface: '架空', lemma: '架空', pos: '名詞', reading: 'かくう' })
    const lines = [{ tokens: [unknown, particle, hoshuu], sentence: '架空は補習。' }]
    const fresh = planBatch(lines, [], 'shiori')
    expect(fresh.map((draft) => draft.lemma)).toEqual(['架空', '補習'])
    expect(fresh[0]?.reading).toBe('かくう')
    expect(fresh[0]?.meaning.length).toBeGreaterThan(0)
    const again = planBatch(lines, [existing], 'shiori')
    expect(again.map((draft) => draft.lemma)).toEqual(['架空'])
    expect(again.some((draft) => draft.lemma === '補習')).toBe(false)
    expect(planBatch(lines, [existing, wordCard('架空', '架空は補習。')], 'shiori')).toEqual([])
    expect(batchLabel(0, '书签')).toBe('都已在书签里')
    expect(batchLabel(2, '旅行')).toBe('将加入 2 张')
  })
})

describe('saved gloss', () => {
  it('labels a word already in the deck as 已加入 and names when it is due', () => {
    expect(glossPrimaryLabel(true)).toBe('已加入')
    expect(glossPrimaryLabel(false)).toBe('加入卡片')
    const now = new Date('2026-04-01T00:00:00.000Z')
    expect(dueHint('2026-04-01T00:10:00.000Z', now)).toBe('10分后到期')
    expect(dueHint('2026-03-01T00:00:00.000Z', now)).toBe('今日到期')
  })
})

describe('cardsForSource', () => {
  const cards = [
    { scriptTitle: '図工室の窓', lemma: '職員', suspended: false, fsrs: { due: '2026-04-01T00:00:00.000Z' } },
    { scriptTitle: '終電のホーム', lemma: '終電', suspended: false, fsrs: { due: '2026-05-01T00:00:00.000Z' } },
  ]
  const titleOf = (card: { scriptTitle: string }) => card.scriptTitle

  it('narrows due cards and the full list to one manuscript', () => {
    expect(sourceTitles(cards, titleOf)).toEqual(['図工室の窓', '終電のホーム'])
    expect(cardsForSource(cards, null, titleOf)).toHaveLength(2)
    const art = cardsForSource(cards, '図工室の窓', titleOf)
    expect(art.map((card) => card.lemma)).toEqual(['職員'])
    const now = new Date('2026-04-01T00:00:00.000Z')
    expect(art.filter((card) => !card.suspended && new Date(card.fsrs.due).getTime() <= now.getTime())).toHaveLength(1)
    expect(cardsForSource(cards, '終電のホーム', titleOf).filter((card) => new Date(card.fsrs.due).getTime() <= now.getTime())).toHaveLength(0)
  })
})

describe('matchesDeckQuery', () => {
  const card = { lemma: '職員', reading: 'しょくいん', meaning: '职员' }

  it('matches lemma, reading, or gloss, and an empty query keeps the card', () => {
    expect(matchesDeckQuery(card, '')).toBe(true)
    expect(matchesDeckQuery(card, '  ')).toBe(true)
    expect(matchesDeckQuery(card, '職員')).toBe(true)
    expect(matchesDeckQuery(card, 'しょく')).toBe(true)
    expect(matchesDeckQuery(card, '职员')).toBe(true)
    expect(matchesDeckQuery(card, '先生')).toBe(false)
  })

  it('keeps a suspended card in the list and out of the due count', () => {
    const now = new Date('2026-04-01T00:00:00.000Z')
    const fsrs = { due: now.toISOString(), reps: 1 }
    const card = { id: 'a', deckId: 'shiori', lemma: '傘', reading: 'かさ', meaning: '雨伞', suspended: false, fsrs }
    const held = { ...card, suspended: true, fsrs }
    expect(held.fsrs).toBe(card.fsrs)
    expect(deckDueLabel(held, now)).toBe('已搁置')
    expect(dueTodayCount([card], now)).toBe(1)
    expect(dueTodayCount([held], now)).toBe(0)
    expect(isSchedulableDue(held, now)).toBe(false)
    expect(cardsInView([held], 'shiori', '').map((item) => item.id)).toEqual(['a'])
    expect(deckDueLabel({ ...held, suspended: false }, now)).toBe('今日到期')
  })

  it('narrows the list by lemma, reading, or gloss', () => {
    const cards = [
      { id: 'a', deckId: 'shiori', lemma: '傘', reading: 'かさ', meaning: '雨伞' },
      { id: 'b', deckId: 'shiori', lemma: '雨', reading: 'あめ', meaning: '雨' },
    ]
    expect(cardsInView(cards, 'shiori', '傘').map((card) => card.id)).toEqual(['a'])
    expect(cardsInView(cards, 'shiori', 'あめ').map((card) => card.id)).toEqual(['b'])
    expect(cardsInView(cards, 'shiori', '雨伞').map((card) => card.id)).toEqual(['a'])
    expect(cardsInView(cards, 'shiori', '')).toHaveLength(2)
    expect(searchMissLabel('', cards)).toBeNull()
    expect(searchMissLabel('雨伞', cards)).toBeNull()
    expect(searchMissLabel('没有这个词', cards)).toBe('没有找到。')
  })
})

describe('filtered deck actions', () => {
  const cards = [
    { id: 'a', deckId: 'shiori', lemma: '職員', reading: 'しょくいん', meaning: '职员' },
    { id: 'b', deckId: 'shiori', lemma: '先生', reading: 'せんせい', meaning: '老师' },
    { id: 'c', deckId: 'other', lemma: '先生', reading: 'せんせい', meaning: '老师' },
  ]

  it('shows the card’s own gloss and the paste title, not an old lexicon line', () => {
    const found = deckRowFinding(
      { meaning: '雨伞\n不要用词表里的伞', scriptId: 'paste-rain', scriptTitle: '伞を閉じよう。' },
      [{ id: 'paste-rain', title: '雨停了', lines: [{ text: '傘を閉じよう。' }] }],
    )
    expect(found.meaning).toBe('雨伞')
    expect(found.source).toBe('雨停了')
  })

  it('lists every deck beside 全部牌组 so the same review can narrow', () => {
    const decks = [
      { id: 'shiori', name: '书签' },
      { id: 'trip', name: '旅行' },
    ]
    expect(reviewDeckChoices(decks).map((item) => item.name)).toEqual(['全部牌组', '书签', '旅行'])
    expect(reviewDeckLabel('all', decks)).toBe('全部牌组')
    expect(reviewDeckLabel('trip', decks)).toBe('旅行')
    const due = { due: '2026-04-01T00:00:00.000Z' }
    const cards = [
      { id: 'umbrella', deckId: 'shiori', suspended: false, fsrs: due, scriptId: '', scriptTitle: '', examples: [] },
      { id: 'rain', deckId: 'trip', suspended: false, fsrs: due, scriptId: '', scriptTitle: '', examples: [] },
    ]
    const across = cardsInReview(cards, { source: null, deckId: 'all', scope: 'due' }, [])
    const trip = cardsInReview(cards, { source: null, deckId: 'trip', scope: 'due' }, [])
    expect(across.map((card) => card.id)).toEqual(['umbrella', 'rain'])
    expect(trip.map((card) => card.id)).toEqual(['rain'])
  })

  it('opens one due review across decks, and stays closed when nothing is due', () => {
    expect(dueReviewHref(0)).toBeNull()
    expect(dueReviewHref(2)).toBe('/review?deck=all')
    const now = new Date('2026-04-01T00:00:00.000Z')
    const due = { due: now.toISOString() }
    const later = { due: new Date('2026-05-01T00:00:00.000Z').toISOString() }
    const cards = [
      { id: 'rain', deckId: 'shiori', suspended: false, fsrs: due },
      { id: 'trip', deckId: 'trip', suspended: false, fsrs: due },
      { id: 'held', deckId: 'trip', suspended: true, fsrs: due },
      { id: 'later', deckId: 'night', suspended: false, fsrs: later },
    ]
    const across = cards.filter((card) => isSchedulableDue(card, now))
    expect(across.map((card) => card.id)).toEqual(['rain', 'trip'])
    expect(new Set(across.map((card) => card.deckId)).size).toBe(2)
  })

  it('reviews and exports only the visible cards, and refuses an empty filter', () => {
    expect(cardsInView(cards, 'shiori', '先生').map((card) => card.id)).toEqual(['b'])
    expect(reviewHref('shiori', cardsInView(cards, 'shiori', '先生'), '先生')).toBe('/review?deck=shiori&cards=b')
    expect(reviewHref('shiori', cardsInView(cards, 'shiori', ''), '')).toBe('/review?deck=shiori')
    expect(cardsInView(cards, 'shiori', '没有的词')).toEqual([])
    expect(reviewHref('shiori', [], '没有的词')).toBeNull()
  })
})

describe('readerJumpFor', () => {
  const scripts = [
    {
      id: 'art-room',
      title: '図工室の窓',
      lines: [{ text: '（放課後。）' }, { text: 'まだいるの。先生は、もう職員室に戻ったよ。' }],
    },
  ]

  it('opens the source script on the line that contains the word', () => {
    const jump = readerJumpFor(
      {
        scriptTitle: '図工室の窓',
        sentence: 'まだいるの。先生は、もう職員室に戻ったよ。',
        lemma: '先生',
        surface: '先生',
      },
      scripts,
    )
    expect(jump).toEqual({ scriptId: 'art-room', lineIndex: 1, lemma: '先生' })
    expect(readerHref(jump!)).toBe('/?script=art-room&line=1&lemma=%E5%85%88%E7%94%9F')
    expect(returnToScriptHref(
      {
        scriptTitle: '図工室の窓',
        sentence: 'まだいるの。先生は、もう職員室に戻ったよ。',
        lemma: '先生',
        surface: '先生',
      },
      scripts,
    )).toBe('/?script=art-room&line=1&lemma=%E5%85%88%E7%94%9F')
  })

  it('stays on review when the manuscript cannot be opened', () => {
    expect(returnToScriptHref(
      { scriptTitle: '没有这篇', sentence: '先生。', lemma: '先生', surface: '先生' },
      scripts,
    )).toBeNull()
    expect(returnToScriptHref(
      { scriptId: 'art-room', scriptTitle: '図工室の窓', sentence: '这句话不在稿子里。', lemma: '不在', surface: '不在' },
      scripts,
    )).toBe('/?script=art-room')
  })
})

describe('filtered countdown', () => {
  const now = new Date('2026-04-01T00:00:00.000Z')
  const soon = new Date(now.getTime() + 10 * 60 * 1000).toISOString()
  const scripts = [
    { id: 'art-room', title: '図工室の窓', lines: [{ text: '職員室。' }] },
    { id: 'paste-1', title: '粘贴文本', lines: [{ text: '朝の駅で手紙を書いた。' }] },
  ]
  const art = {
    id: 'art',
    deckId: 'shiori',
    scriptId: 'art-room',
    scriptTitle: '図工室の窓',
    suspended: false,
    fsrs: { due: soon },
  }
  const paste = {
    id: 'paste',
    deckId: 'shiori',
    scriptId: 'paste-1',
    scriptTitle: '朝の駅で手紙を書いた。',
    suspended: true,
    fsrs: { due: soon },
  }
  const otherDeck = {
    id: 'other',
    deckId: 'other',
    scriptId: 'paste-1',
    scriptTitle: '朝の駅で手紙を書いた。',
    suspended: false,
    fsrs: { due: soon },
  }

  it('ignores a card that belongs to another manuscript, deck, or the suspended set', () => {
    const slice = { source: '朝の駅で手紙を書いた。', deckId: 'shiori', scope: 'due' as const }
    expect(reviewCountdown([art, paste, otherDeck], slice, scripts, now)).toBeNull()
    const walked = walkAllSlice(slice)
    expect(walked.source).toBe(slice.source)
    expect(walked.deckId).toBe(slice.deckId)
    expect(reviewCountdown([art, paste, otherDeck], walked, scripts, now)).toBeNull()
    expect(reviewCountdown([art], { source: '図工室の窓', deckId: 'shiori', scope: 'due' }, scripts, now)).toBe('10分后')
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

  it('keeps a later gloss edit and hides undo when the grade cannot be reversed', () => {
    const now = new Date('2026-04-01T00:00:00.000Z')
    const before = wordCard('補習', '今日の補習。')
    const after = { ...applyGrade(before, 'good', now), note: '自己的注' }
    const restored = applyUndo([after], { before, grade: 'good' })
    expect(restored[0]?.fsrs).toEqual(before.fsrs)
    expect(restored[0]?.note).toBe('自己的注')
    expect(canUndo(restored, { before, grade: 'good' })).toBe(false)
    expect(canUndo([], { before, grade: 'good' })).toBe(false)
    expect(liveUndoStack([], [{ before, grade: 'good' }])).toEqual([])
    expect(liveUndoStack([after], [{ before, grade: 'good' }])).toHaveLength(1)
    expect(canUndo([before], { before, grade: 'good', snooze: true })).toBe(true)
    expect(applyUndo([before], { before, grade: 'good', snooze: true })[0]?.fsrs).toBe(before.fsrs)
  })

  it('restores the same sitting after a reload and starts fresh for another deck', async () => {
    const now = new Date('2026-04-01T00:00:00.000Z')
    const before = wordCard('補習', '今日の補習。')
    const after = applyGrade(before, 'good', now)
    const sitting = {
      id: 'sit-1',
      scope: 'due' as const,
      deckId: 'shiori',
      filterKey: '',
      entries: [{ before, grade: 'good' as const }],
    }
    const store = memoryStore()
    await store.savePrefs({ ...defaultPrefs(), sitting })
    const loaded = await store.load()
    expect(sameSitting(loaded.prefs.sitting, 'shiori')).toBe(true)
    expect(sameSitting(loaded.prefs.sitting, 'other')).toBe(false)
    expect(liveUndoStack([after], loaded.prefs.sitting?.entries ?? [])).toHaveLength(1)
    expect(canUndo([after], loaded.prefs.sitting?.entries[0])).toBe(true)
  })

  it('keeps a grade undoable after the manuscript or scope changes, until the deck changes', () => {
    const now = new Date('2026-04-01T00:00:00.000Z')
    const before = wordCard('職員', '職員室に戻ったよ。')
    const letter = wordCard('手紙', '朝の駅で手紙を書いた。')
    const sitting = {
      id: 'sit-2',
      scope: 'due' as const,
      deckId: 'shiori',
      filterKey: '',
      entries: [{ before, grade: 'good' as const }],
    }
    expect(sameSitting(sitting, 'shiori')).toBe(true)
    expect(sameSitting({ ...sitting, scope: 'all', filterKey: before.id }, 'shiori')).toBe(true)
    expect(sameSitting(sitting, 'other')).toBe(false)
    const entry = sitting.entries[0]
    expect(undoInView(entry, [before, letter])).toBe(true)
    expect(undoInView(entry, [before])).toBe(true)
    expect(undoInView(entry, [letter])).toBe(false)
    expect(canUndo([applyGrade(before, 'good', now), letter], entry)).toBe(true)
  })
})

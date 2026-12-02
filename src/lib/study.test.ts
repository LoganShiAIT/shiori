import { describe, expect, it } from 'vitest'
import { createKnowledgeCard, draftWordCard, type KnowledgeCard } from './cards.ts'
import { autoSpeechText } from './reviewPrefs.ts'
import type { AnalyzedToken } from './tokens.ts'
import {
  DEFAULT_STUDY_MODE,
  facePlan,
  listenCue,
  LISTEN_AGAIN,
  listeningFace,
  reviewSpeechControls,
  reviewPhase,
  sessionRecapLine,
  sessionEndActions,
  emptyDueCopy,
  soonestDue,
  STUDY_MODE_LABEL,
  type StudyMode,
} from './study.ts'

const token: AnalyzedToken = {
  surface: '補習',
  lemma: '補習',
  reading: 'ほしゅう',
  pos: '名詞',
  posDetail: '一般',
  conjugatedType: '*',
  conjugatedForm: '*',
  segments: [{ text: '補習', ruby: 'ほしゅう' }],
  clickable: true,
}

function card(): KnowledgeCard {
  return createKnowledgeCard(
    draftWordCard({
      tokens: [token],
      index: 0,
      sentence: '今日の補習。',
      deckId: 'shiori',
    }),
    new Date('2026-04-01T00:00:00.000Z'),
    'card-1',
  )
}

describe('study modes', () => {
  it('defaults new cards to 认读', () => {
    expect(DEFAULT_STUDY_MODE).toBe('read')
    expect(STUDY_MODE_LABEL.read).toBe('认读')
    expect(card().mode).toBe('read')
  })

  it('hides the reading on a 认读 front and shows it on the back', () => {
    expect(facePlan('read', false)).toMatchObject({ lemma: true, reading: false, meaning: false, cloze: true })
    expect(facePlan('read', true)).toMatchObject({ lemma: true, reading: true, meaning: true, sentence: true })
  })

  it('shows the reading on a 释义 front and keeps the meaning on the back', () => {
    expect(facePlan('gloss', false)).toMatchObject({ lemma: true, reading: true, meaning: false, cloze: false })
    expect(facePlan('gloss', true).meaning).toBe(true)
  })

  it('keeps speech off the 认读 front and allows it once the word is visible', () => {
    expect(reviewSpeechControls('read', false)).toEqual({ word: false, sentence: false })
    expect(reviewSpeechControls('gloss', false)).toEqual({ word: true, sentence: false })
    expect(reviewSpeechControls('context', false)).toEqual({ word: false, sentence: false })
    expect(reviewSpeechControls('read', true)).toEqual({ word: true, sentence: true })
    expect(reviewSpeechControls('gloss', true)).toEqual({ word: true, sentence: true })
    expect(reviewSpeechControls('context', true)).toEqual({ word: true, sentence: true })
  })

  it('hides the headword on a 听音 front and shows the full answer after the flip', () => {
    expect(listeningFace('listen', false)).toBe(true)
    expect(listeningFace('listen', true)).toBe(false)
    expect(listeningFace('read', false)).toBe(false)
    expect(facePlan('listen', false)).toEqual({
      lemma: false,
      reading: false,
      meaning: false,
      cloze: false,
      sentence: false,
    })
    expect(facePlan('listen', true)).toMatchObject({ lemma: true, reading: true, meaning: true, sentence: true })
    expect(reviewSpeechControls('listen', false)).toEqual({ word: false, sentence: false })
    expect(reviewSpeechControls('listen', true)).toEqual({ word: true, sentence: true })
    expect(LISTEN_AGAIN).toBe('再听一遍（R）')
    expect(listenCue(null, { cardId: 'card-1', mode: 'listen', revealed: false })).toBe(true)
    expect(listenCue({ cardId: 'card-1', mode: 'read' }, { cardId: 'card-1', mode: 'listen', revealed: false })).toBe(true)
    expect(listenCue({ cardId: 'card-1', mode: 'listen' }, { cardId: 'card-2', mode: 'listen', revealed: false })).toBe(true)
    expect(listenCue({ cardId: 'card-1', mode: 'listen' }, { cardId: 'card-1', mode: 'listen', revealed: false })).toBe(false)
    expect(listenCue({ cardId: 'card-1', mode: 'listen' }, { cardId: 'card-1', mode: 'listen', revealed: true })).toBe(false)
    const heard = { lemma: '窓', reading: 'まど', sentence: '窓の外。' }
    expect(autoSpeechText('lemma', false, heard)).toBe('まど')
    expect(autoSpeechText('context', false, heard)).toBe('窓の外。')
  })

  it('shows only the blanked sentence on a 语境 front', () => {
    expect(facePlan('context', false)).toEqual({
      lemma: false,
      reading: false,
      meaning: false,
      cloze: true,
      sentence: false,
    })
    expect(facePlan('context', true)).toMatchObject({ lemma: true, reading: true, meaning: true })
  })

  it('keeps FSRS state when the mode changes', () => {
    const original = card()
    const graded = {
      ...original,
      fsrs: { ...original.fsrs, reps: 3, lapses: 1, due: '2026-05-01T00:00:00.000Z' },
    }
    const modes: StudyMode[] = ['read', 'gloss', 'context', 'listen']
    for (const mode of modes) {
      const next = { ...graded, mode }
      expect(next.fsrs).toEqual(graded.fsrs)
      expect(next.fsrs.reps).toBe(3)
      expect(next.fsrs.lapses).toBe(1)
      expect(next.id).toBe(graded.id)
    }
  })
})

describe('session recap', () => {
  it('writes one quiet line for the round', () => {
    expect(sessionRecapLine({ reviewed: 4, again: 1, hard: 1, good: 2, easy: 0 })).toBe(
      '本轮复习 4 张 · 重来 1 · 困难 1 · 一般 2 · 容易 0',
    )
  })
})

describe('reviewPhase', () => {
  it('routes an empty deck, a quiet due list, a card, and the end of a session', () => {
    expect(reviewPhase({ poolCount: 0, queueCount: 0, seen: 0, scope: 'due', index: 0 })).toBe('no-cards')
    expect(reviewPhase({ poolCount: 4, queueCount: 0, seen: 0, scope: 'due', index: 0 })).toBe('none-due')
    expect(reviewPhase({ poolCount: 4, queueCount: 2, seen: 0, scope: 'due', index: 0 })).toBe('card')
    expect(reviewPhase({ poolCount: 4, queueCount: 0, seen: 3, scope: 'due', index: 0 })).toBe('complete')
    expect(reviewPhase({ poolCount: 4, queueCount: 4, seen: 4, scope: 'all', index: 4 })).toBe('complete')
    expect(reviewPhase({ poolCount: 4, queueCount: 4, seen: 1, scope: 'all', index: 1 })).toBe('card')
  })
})

describe('sessionEndActions', () => {
  it('keeps the two end-of-session actions as separate labels', () => {
    const actions = sessionEndActions(true)
    expect(actions).toEqual(['回到阅读', '撤销上一张'])
    expect(actions).toHaveLength(2)
    expect(actions.join(' · ')).toBe('回到阅读 · 撤销上一张')
    expect(actions.join('')).toBe('回到阅读撤销上一张')
    expect(actions.join(' · ')).not.toBe(actions.join(''))
    expect(sessionEndActions(false)).toEqual(['回到阅读'])
  })
})

describe('soonestDue', () => {
  it('names the next future card and ignores cards already due', () => {
    const now = new Date('2026-04-01T00:00:00.000Z')
    expect(
      soonestDue(['2026-03-01T00:00:00.000Z', '2026-04-01T00:10:00.000Z', '2026-04-03T00:00:00.000Z'], now),
    ).toBe('10分后')
    expect(soonestDue(['2026-03-01T00:00:00.000Z'], now)).toBeNull()
  })

  it('omits the countdown when nothing in the filter is coming due', () => {
    expect(emptyDueCopy(null)).toBe('这一叠先歇着。')
    expect(emptyDueCopy(null, false)).toBe('这一叠先歇着。')
    expect(emptyDueCopy(null, true)).toBe('此稿先歇着。')
    expect(emptyDueCopy('10分后', true)).toBe('下一张 10分后。')
  })

  it('rests an all-decks due queue without a one-deck or one-text line', () => {
    expect(emptyDueCopy(null, false, true)).toBe('到期的先歇着。')
    expect(emptyDueCopy(null, true, true)).toBe('此稿先歇着。')
    expect(emptyDueCopy(null, false, false)).toBe('这一叠先歇着。')
    expect(emptyDueCopy('10分后', false, true)).toBe('下一张 10分后。')
  })
})

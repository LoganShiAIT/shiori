import { describe, expect, it } from 'vitest'
import { clozeSpan } from './cloze.ts'
import { applyGrade } from './cards.ts'
import { restoredReview } from './deckActions.ts'
import { memoryStore } from './aiExplain.ts'
import { createKnowledgeCard, draftWordCard } from './cards.ts'
import type { AnalyzedToken } from './tokens.ts'
import { speakText, writeUtterance, type SpeechSink, type SpeechUtterance } from './speech.ts'
import {
  DEFAULT_SPEECH_PREFS,
  REVIEW_HINT,
  autoSpeechText,
  contextPieces,
  loadSpeechPrefs,
  reviewKeyAction,
  reviewKeyWhen,
  saveSpeechPrefs,
  reviewFrontLabel,
  shownFront,
  speechRateLabel,
} from './reviewPrefs.ts'

const token: AnalyzedToken = {
  surface: '窓',
  lemma: '窓',
  reading: 'まど',
  pos: '名詞',
  posDetail: '一般',
  conjugatedType: '*',
  conjugatedForm: '*',
  segments: [{ text: '窓', ruby: 'まど' }],
  clickable: true,
}

function card(sentence: string) {
  return createKnowledgeCard(
    draftWordCard({ tokens: [token], index: 0, sentence, deckId: 'shiori' }),
    new Date('2026-04-01T00:00:00.000Z'),
    'card-mado',
  )
}

describe('speech preferences', () => {
  it('stores the rate and auto-read, and falls back when nothing is saved', () => {
    const store = memoryStore()
    expect(loadSpeechPrefs(store)).toEqual(DEFAULT_SPEECH_PREFS)
    expect(loadSpeechPrefs(null).auto).toBe(false)
    const saved = saveSpeechPrefs(store, { rate: 0.8, auto: true, front: 'context' })
    expect(saved).toEqual({ rate: 0.8, auto: true, front: 'context' })
    expect(loadSpeechPrefs(store)).toEqual({ rate: 0.8, auto: true, front: 'context' })
    saveSpeechPrefs(store, { rate: 1.15, auto: false, front: 'lemma' })
    expect(loadSpeechPrefs(store).rate).toBe(1.15)
    store.setItem('shiori.speech', '{"rate":9,"auto":"yes","front":"nope"}')
    expect(loadSpeechPrefs(store)).toEqual(DEFAULT_SPEECH_PREFS)
    expect(speechRateLabel(0.8)).toBe('0.8×')
    expect(speechRateLabel(1)).toBe('1.0×')
    expect(speechRateLabel(1.15)).toBe('1.15×')
  })

  it('writes the chosen rate onto the utterance speechSynthesis will speak', () => {
    const request: SpeechUtterance = { text: 'まど', lang: 'ja-JP' }
    for (const rate of [0.8, 1, 1.15] as const) {
      const utterance = { text: '', lang: '', rate: 0 }
      writeUtterance(utterance, request, rate)
      expect(utterance).toEqual({ text: 'まど', lang: 'ja-JP', rate })
    }
    const spoken: { rate?: number; text: string }[] = []
    const sink: SpeechSink = {
      speak: (utterance) => {
        const next = { text: '', lang: '', rate: 0 }
        writeUtterance(next, utterance, 0.8)
        spoken.push(next)
      },
    }
    expect(speakText(sink, 'まど')).toBe(true)
    expect(spoken[0]?.rate).toBe(0.8)
    expect(() => speakText(null, autoSpeechText('lemma', false, { lemma: '窓', reading: 'まど', sentence: '窓。' }))).not.toThrow()
  })
})

describe('review front', () => {
  it('shows the sentence on 例句 and falls back to the headword when the sentence is empty', () => {
    expect(reviewFrontLabel('lemma')).toBe('词头')
    expect(reviewFrontLabel('context')).toBe('例句')
    expect(shownFront('lemma', '窓の外。')).toBe('lemma')
    expect(shownFront('context', '窓の外。')).toBe('context')
    expect(shownFront('context', '   ')).toBe('lemma')
    const sentence = '窓の外は、薄い雲。'
    const pieces = contextPieces(sentence, clozeSpan(sentence, { lemma: '窓', surface: '窓' }))
    expect(pieces.find((piece) => piece.marked)?.text).toBe('窓')
    expect(pieces.some((piece) => piece.text.includes('まど'))).toBe(false)
    expect(autoSpeechText('context', false, { lemma: '窓', reading: 'まど', sentence })).toBe(sentence)
    expect(autoSpeechText('context', true, { lemma: '窓', reading: 'まど', sentence })).toBe('まど')
    expect(autoSpeechText('lemma', false, { lemma: '窓', reading: 'まど', sentence })).toBe('まど')
    expect(autoSpeechText('lemma', true, { lemma: '窓', reading: '', sentence: '' })).toBe('窓')
    expect(autoSpeechText('context', false, { lemma: '窓', reading: 'まど', sentence: '' })).toBe('まど')
  })
})

describe('review keys and undo', () => {
  it('maps Space, the grade keys, R, and Z, and stays quiet inside an empty undo', () => {
    expect(REVIEW_HINT).toBe('Space 翻面 · 1–4 评分 · R 朗读 · A 慢速再听 · S 稍后再看 · Z 撤回')
    expect(reviewKeyAction(' ', false, false)).toBe('flip')
    expect(reviewKeyAction(' ', true, false)).toBe('none')
    expect(reviewKeyAction('1', false, false)).toBe('none')
    expect(reviewKeyAction('1', true, false)).toBe('again')
    expect(reviewKeyAction('4', true, true)).toBe('easy')
    expect(reviewKeyAction('r', false, false)).toBe('speak')
    expect(reviewKeyAction('a', false, false)).toBe('slow')
    expect(reviewKeyAction('A', true, false)).toBe('slow')
    expect(reviewKeyAction('s', false, false)).toBe('snooze')
    expect(reviewKeyAction('S', true, false)).toBe('snooze')
    expect(reviewKeyWhen(false, 'INPUT', 's', true, false)).toBe('none')
    expect(reviewKeyWhen(false, 'INPUT', 'a', false, false)).toBe('none')
    expect(reviewKeyWhen(false, 'BUTTON', 'a', false, false)).toBe('slow')
    expect(reviewKeyWhen(true, 'DIV', 'S', false, false)).toBe('none')
    expect(reviewKeyAction('Enter', false, false)).toBe('flip')
    expect(reviewKeyAction('Enter', true, false)).toBe('none')
    expect(reviewKeyAction('e', true, false)).toBe('edit')
    expect(reviewKeyAction('E', false, false)).toBe('none')
    expect(reviewKeyAction('Z', true, true)).toBe('undo')
    expect(reviewKeyAction('z', true, false)).toBe('none')
    for (const mode of ['read', 'gloss', 'context', 'listen'] as const) {
      expect(mode).toBeTruthy()
      expect(reviewKeyAction(' ', false, false)).toBe('flip')
      expect(reviewKeyAction('1', true, false)).toBe('again')
      expect(reviewKeyAction('r', true, false)).toBe('speak')
      expect(reviewKeyAction('e', true, false)).toBe('edit')
    }
    expect(reviewKeyWhen(false, 'INPUT', ' ', false, false)).toBe('none')
    expect(reviewKeyWhen(false, 'TEXTAREA', 'Enter', false, false)).toBe('none')
    expect(reviewKeyWhen(true, 'DIV', '1', true, false)).toBe('none')
    expect(reviewKeyWhen(true, 'DIV', 'e', true, false)).toBe('edit')
    for (const key of [' ', '1', '2', '3', '4', 'r', 'R', 'z', 'Z']) {
      expect(reviewKeyWhen(true, 'BODY', key, true, true)).toBe('none')
      expect(reviewKeyWhen(false, 'TEXTAREA', key, true, true)).toBe('none')
    }
    expect(reviewKeyWhen(false, 'BUTTON', '1', true, true)).toBe('again')
    expect(reviewKeyWhen(false, 'BUTTON', ' ', false, false)).toBe('flip')
  })

  it('puts the card back at its queue index with the FSRS state from before the grade', () => {
    const now = new Date('2026-04-01T08:00:00.000Z')
    const before = card('窓の外は、薄い雲。')
    const graded = applyGrade(before, 'easy', now)
    expect(graded.fsrs).not.toEqual(before.fsrs)
    const other = { ...card('雲。'), id: 'card-kumo' }
    const restored = restoredReview([graded, other], { before, grade: 'easy', index: 1 })
    expect(restored.index).toBe(1)
    expect(restored.cards[1]).toBe(other)
    const cardAgain = restored.cards[0]
    expect(cardAgain?.fsrs).toEqual(before.fsrs)
    expect(cardAgain?.fsrs.due).toBe(before.fsrs.due)
    expect(cardAgain?.fsrs.stability).toBe(before.fsrs.stability)
    expect(cardAgain?.fsrs.difficulty).toBe(before.fsrs.difficulty)
    expect(cardAgain?.fsrs.scheduled_days).toBe(before.fsrs.scheduled_days)
    expect(cardAgain?.fsrs.reps).toBe(before.fsrs.reps)
    expect(cardAgain?.fsrs.lapses).toBe(before.fsrs.lapses)
    expect(cardAgain?.fsrs.state).toBe(before.fsrs.state)
    expect(cardAgain?.id).toBe(before.id)
  })
})

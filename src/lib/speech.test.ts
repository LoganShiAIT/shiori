import { describe, expect, it } from 'vitest'
import {
  SPEECH_LANG,
  canSpeak,
  closingMarkGroups,
  reviewSpeechChange,
  speechRequest,
  speakText,
  stopSpeech,
  type SpeechSink,
  type SpeechUtterance,
} from './speech.ts'

describe('closing marks', () => {
  it('keeps a sentence-final 。 with the previous word', () => {
    const surfaces = ['ずるい', 'よ', '。']
    expect(closingMarkGroups(surfaces)).toEqual([[0], [1, 2]])
    expect(closingMarkGroups(['空', 'を', '見る', '。'])).toEqual([[0], [1], [2, 3]])
    expect(closingMarkGroups(['。'])).toEqual([[0]])
  })
})

describe('speech', () => {
  function stub() {
    const spoken: SpeechUtterance[] = []
    let cancelled = 0
    const sink: SpeechSink = {
      cancel: () => {
        cancelled += 1
      },
      speak: (utterance) => {
        spoken.push(utterance)
      },
    }
    return { sink, spoken, cancelled: () => cancelled }
  }

  it('reads a word and a sentence in ja-JP', () => {
    expect(speechRequest('空', true)).toEqual({ text: '空', lang: SPEECH_LANG })
    expect(speechRequest('  空を見る。  ', true)).toEqual({ text: '空を見る。', lang: SPEECH_LANG })
    expect(SPEECH_LANG).toBe('ja-JP')
    const word = stub()
    expect(speakText(word.sink, '空')).toBe(true)
    expect(word.spoken).toEqual([{ text: '空', lang: 'ja-JP' }])
    expect(word.cancelled()).toBe(1)
    const sentence = stub()
    expect(speakText(sentence.sink, '空を見る。')).toBe(true)
    expect(sentence.spoken[0]).toEqual({ text: '空を見る。', lang: 'ja-JP' })
  })

  it('cancels the previous utterance when a new one starts, and when the card, mode, or page is left', () => {
    const events: string[] = []
    const sink: SpeechSink = {
      cancel: () => {
        events.push('cancel')
      },
      speak: (utterance) => {
        events.push(utterance.text)
      },
    }
    expect(speakText(sink, '空')).toBe(true)
    expect(speakText(sink, '空を見る。')).toBe(true)
    expect(events).toEqual(['cancel', '空', 'cancel', '空を見る。'])
    expect(reviewSpeechChange(null, { cardId: 'a', mode: 'read' })).toBeNull()
    expect(reviewSpeechChange({ cardId: 'a', mode: 'read' }, { cardId: 'b', mode: 'read' })).toBe('card')
    expect(reviewSpeechChange({ cardId: 'a', mode: 'read' }, { cardId: 'a', mode: 'gloss' })).toBe('mode')
    expect(reviewSpeechChange({ cardId: 'a', mode: 'read' }, { cardId: 'a', mode: 'read' })).toBeNull()
    stopSpeech(sink)
    expect(events.at(-1)).toBe('cancel')
    expect(() => stopSpeech(null)).not.toThrow()
  })

  it('stays quiet when speech is unavailable or there is nothing to read', () => {
    expect(canSpeak(null)).toBe(false)
    expect(canSpeak(undefined)).toBe(false)
    expect(speechRequest('空', false)).toBeNull()
    expect(speechRequest('   ', true)).toBeNull()
    expect(speakText(null, '空')).toBe(false)
    const sink = stub()
    expect(speakText(sink.sink, '  ')).toBe(false)
    expect(sink.spoken).toEqual([])
    expect(sink.cancelled()).toBe(0)
  })
})

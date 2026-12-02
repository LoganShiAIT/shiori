import { describe, expect, it } from 'vitest'
import {
  SLOW_SPEECH_RATE,
  SPEECH_LANG,
  canSpeak,
  closingMarkGroups,
  reviewSpeechChange,
  getSpeechPhase,
  haltSpeech,
  playSpeech,
  resetSpeechPhase,
  speechLabel,
  speechRequest,
  speakText,
  stopSpeech,
  writeUtterance,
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
    expect(SLOW_SPEECH_RATE).toBe(0.8)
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

  it('shows 停止 while that control is playing, then returns to 朗读 or 读这句', () => {
    resetSpeechPhase()
    const events: string[] = []
    const sink: SpeechSink = {
      cancel: () => {
        events.push('cancel')
      },
      speak: (utterance) => {
        events.push(utterance.text)
      },
    }
    const word = '朗读:空'
    const sentence = '读这句:空を見る。'
    expect(speechLabel('朗读', getSpeechPhase(), word)).toBe('朗读')
    expect(playSpeech(word, sink, '空')).toBe(true)
    expect(speechLabel('朗读', getSpeechPhase(), word)).toBe('停止')
    expect(speechLabel('读这句', getSpeechPhase(), sentence)).toBe('读这句')
    expect(playSpeech(sentence, sink, '空を見る。')).toBe(true)
    expect(speechLabel('朗读', getSpeechPhase(), word)).toBe('朗读')
    expect(speechLabel('读这句', getSpeechPhase(), sentence)).toBe('停止')
    expect(events).toEqual(['cancel', '空', 'cancel', '空を見る。'])
    haltSpeech(sink)
    expect(speechLabel('读这句', getSpeechPhase(), sentence)).toBe('读这句')
    expect(events.at(-1)).toBe('cancel')
    expect(playSpeech(word, null, '空')).toBe(false)
    expect(getSpeechPhase().id).toBeNull()
    let finish: () => void = () => undefined
    const ending: SpeechSink = {
      speak: (_utterance, hooks) => {
        finish = () => hooks?.onend?.()
      },
    }
    expect(playSpeech(word, ending, '空')).toBe(true)
    expect(speechLabel('朗读', getSpeechPhase(), word)).toBe('停止')
    finish()
    expect(speechLabel('朗读', getSpeechPhase(), word)).toBe('朗读')
    resetSpeechPhase()
  })

  it('stays quiet when speech is unavailable or there is nothing to read', () => {
    expect(canSpeak(null)).toBe(false)
    expect(canSpeak(undefined)).toBe(false)
    expect(speechRequest('空', false)).toBeNull()
    expect(speechRequest('   ', true)).toBeNull()
    const voiced = { text: '', lang: '', rate: 0 }
    writeUtterance(voiced, { text: 'まど', lang: 'ja-JP' }, 1, { voiceURI: 'kyoko' })
    expect(voiced).toEqual({ text: 'まど', lang: 'ja-JP', rate: 1, voice: { voiceURI: 'kyoko' } })
    const plain = { text: '', lang: '', rate: 0 }
    writeUtterance(plain, { text: 'まど', lang: 'ja-JP' }, 1, null)
    expect(plain).toEqual({ text: 'まど', lang: 'ja-JP', rate: 1 })
    expect(speakText(null, '空')).toBe(false)
    const sink = stub()
    expect(speakText(sink.sink, '  ')).toBe(false)
    expect(sink.spoken).toEqual([])
    expect(sink.cancelled()).toBe(0)
  })
})

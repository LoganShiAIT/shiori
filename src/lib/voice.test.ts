import { describe, expect, it } from 'vitest'
import { memoryStore } from './aiExplain.ts'
import { isJapaneseVoice, japaneseVoices, loadVoiceURI, resolveVoice, saveVoiceURI } from './voice.ts'

const voices = [
  { name: 'Kyoko', lang: 'ja-JP', voiceURI: 'kyoko' },
  { name: 'Otoya', lang: 'ja_JP', voiceURI: 'otoya' },
  { name: 'Samantha', lang: 'en-US', voiceURI: 'sam' },
  { name: '中文', lang: 'zh-CN', voiceURI: 'zh' },
]

describe('japanese voices', () => {
  it('keeps only ja voices and falls back when the saved voice is gone', () => {
    expect(isJapaneseVoice({ lang: 'ja' })).toBe(true)
    expect(isJapaneseVoice({ lang: 'JA-JP' })).toBe(true)
    expect(isJapaneseVoice({ lang: 'en-US' })).toBe(false)
    expect(japaneseVoices(voices).map((voice) => voice.voiceURI)).toEqual(['kyoko', 'otoya'])
    expect(resolveVoice(voices, 'kyoko')?.name).toBe('Kyoko')
    expect(resolveVoice(voices, 'sam')).toBeNull()
    expect(resolveVoice(voices, '')).toBeNull()
    expect(resolveVoice(voices, 'missing')).toBeNull()
    const store = memoryStore()
    expect(loadVoiceURI(store)).toBe('')
    expect(loadVoiceURI(null)).toBe('')
    expect(saveVoiceURI(store, 'kyoko')).toBe('kyoko')
    expect(loadVoiceURI(store)).toBe('kyoko')
    store.setItem('shiori.voice', '   ')
    expect(loadVoiceURI(store)).toBe('')
  })
})

import { describe, expect, it } from 'vitest'
import { memoryStore } from './aiExplain.ts'
import { exportBackup, mergeBackup, parseBackup } from './backup.ts'
import { defaultPrefs } from './db.ts'
import {
  NO_JA_VOICES,
  VOICE_CAST_LABEL,
  assignCharacterVoice,
  assignedVoice,
  loadCharacterVoices,
  mergeCharacterVoices,
  saveCharacterVoices,
  voiceForReview,
} from './characterVoices.ts'

describe('character voices', () => {
  it('remembers a voice for one character and leaves narration on the global voice', () => {
    const store = memoryStore()
    expect(loadCharacterVoices(null)).toEqual({})
    expect(loadCharacterVoices(store)).toEqual({})
    const saved = saveCharacterVoices(
      store,
      assignCharacterVoice({}, 'art-room', '小春', 'kyoko'),
    )
    expect(saved).toEqual({ 'art-room': { 小春: 'kyoko' } })
    expect(loadCharacterVoices(store)).toEqual(saved)
    expect(assignedVoice(saved, 'art-room', '小春')).toBe('kyoko')
    expect(assignedVoice(saved, 'art-room', '透')).toBe('')
    expect(assignedVoice(saved, 'art-room', '')).toBe('')
    expect(assignedVoice(saved, '', '小春')).toBe('')
    const cleared = assignCharacterVoice(saved, 'art-room', '小春', '  ')
    expect(cleared).toEqual({})
    expect(assignCharacterVoice(saved, ' ', '小春', 'otoya')).toEqual(saved)
    expect(VOICE_CAST_LABEL).toBe('角色音色')
    expect(NO_JA_VOICES).toBe('这台浏览器还没有日语音色。')
  })

  it('uses the sentence’s character when a card can name one', () => {
    const book = { 'art-room': { 小春: 'kyoko', 透: 'otoya' }, 'last-train': { 澪: 'nanami' } }
    expect(
      voiceForReview(book, {
        speaker: '透',
        scriptId: 'art-room',
        sentence: '一緒にいよう。',
        examples: [
          { sentence: '一緒にいよう。', speaker: '透', scriptId: 'art-room' },
          { sentence: '終電、来ちゃう。', speaker: '圭', scriptId: 'last-train' },
        ],
      }),
    ).toBe('otoya')
    expect(
      voiceForReview(book, {
        speaker: '透',
        scriptId: 'art-room',
        sentence: '終電、来ちゃう。',
        examples: [{ sentence: '終電、来ちゃう。', speaker: '圭', scriptId: 'last-train' }],
      }),
    ).toBe('')
    expect(voiceForReview(book, { speaker: '澪', scriptId: 'last-train', sentence: '行って。' })).toBe('nanami')
    expect(voiceForReview(book, { speaker: '', scriptId: 'art-room', sentence: '（夜。）' })).toBe('')
  })

  it('rides along in a backup and stays empty in an older file', () => {
    const now = new Date('2026-12-02T00:00:00.000Z')
    const deck = { id: 'shiori', name: '栞', createdAt: now.toISOString() }
    const book = { 'art-room': { 小春: 'kyoko' } }
    const file = exportBackup(
      {
        decks: [deck],
        cards: [],
        scripts: [],
        prefs: defaultPrefs(),
        knownWords: [],
        characterVoices: book,
      },
      now,
    )
    expect(file.characterVoices).toEqual(book)
    const parsed = parseBackup(JSON.stringify(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const merged = mergeBackup(
      {
        decks: [deck],
        cards: [],
        scripts: [],
        prefs: defaultPrefs(),
        knownWords: [],
        characterVoices: { 'art-room': { 透: 'otoya' }, 'last-train': { 澪: 'nanami' } },
      },
      parsed.backup,
    )
    expect(merged.characterVoices).toEqual({
      'art-room': { 透: 'otoya', 小春: 'kyoko' },
      'last-train': { 澪: 'nanami' },
    })
    expect(mergeCharacterVoices({ 'art-room': { 小春: 'old' } }, { 'art-room': { 小春: 'kyoko' } })).toEqual({
      'art-room': { 小春: 'kyoko' },
    })
    const legacy = parseBackup(JSON.stringify({ version: 1, decks: [deck], cards: [] }))
    expect(legacy.ok).toBe(true)
    if (!legacy.ok) return
    expect(legacy.backup.characterVoices).toEqual({})
  })
})

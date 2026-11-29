import { describe, expect, it } from 'vitest'
import { showRuby } from './furiganaMode.ts'
import { defaultPrefs, memoryStore } from './db.ts'

describe('showRuby', () => {
  const saved = new Set(['先生'])

  it('shows every reading, only unknown words, or none', () => {
    expect(showRuby('all', '先生', saved)).toBe(true)
    expect(showRuby('all', '空', saved)).toBe(true)
    expect(showRuby('new', '先生', saved)).toBe(false)
    expect(showRuby('new', '空', saved)).toBe(true)
    expect(showRuby('off', '先生', saved)).toBe(false)
    expect(showRuby('off', '空', saved)).toBe(false)
  })
})

describe('furigana preference', () => {
  it('restores the saved furigana mode', async () => {
    const store = memoryStore()
    expect((await store.load()).prefs.furigana).toBe('all')
    await store.savePrefs({ ...defaultPrefs(), furigana: 'new' })
    expect((await store.load()).prefs.furigana).toBe('new')
  })

  it('restores the last chosen deck with the other preferences', async () => {
    const store = memoryStore()
    expect((await store.load()).prefs.chosenDeckId).toBe('shiori')
    await store.savePrefs({ ...defaultPrefs(), chosenDeckId: 'trip', furigana: 'off', studyMode: 'gloss' })
    const prefs = (await store.load()).prefs
    expect(prefs.chosenDeckId).toBe('trip')
    expect(prefs.furigana).toBe('off')
    expect(prefs.studyMode).toBe('gloss')
  })
})

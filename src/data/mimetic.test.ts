import { describe, expect, it } from 'vitest'
import { MIMETIC } from './mimetic.ts'
import { lookupLex } from '../lib/dictionary.ts'

describe('mimetic and feeling words', () => {
  it('adds eighty glosses and hits the words a galgame line keeps whole', () => {
    expect(MIMETIC.length).toBeGreaterThanOrEqual(80)
    for (const entry of MIMETIC) {
      expect(lookupLex(entry.lemma, entry.reading)?.meanings[0], entry.lemma).toBe(entry.meanings[0])
    }
    expect(lookupLex('どきどき', 'どきどき')?.meanings[0]).toContain('心跳')
    expect(lookupLex('ぼんやり')?.meanings[0]).toContain('发呆')
    expect(lookupLex('ぎゅっと')?.meanings[0]).toContain('紧紧')
    expect(lookupLex('ため息')?.meanings[0]).toBe('叹气')
    expect(lookupLex('見上げる')?.reading).toBe('みあげる')
    expect(lookupLex('放課後')?.meanings[0]).toBe('放学后')
    expect(lookupLex('しょんぼり')?.meanings[0]).toContain('无精打采')
  })
})
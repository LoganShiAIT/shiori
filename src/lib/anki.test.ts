import { describe, expect, it } from 'vitest'
import { toAnkiTsv } from './anki.ts'

describe('toAnkiTsv', () => {
  it('writes a tab file Anki can import', () => {
    const text = toAnkiTsv([
      {
        lemma: '補習',
        reading: 'ほしゅう',
        meaning: '课外补习',
        sentence: '今日の補習、サボる。',
        deck: '书签',
      },
    ])
    expect(text).toContain('#separator:tab')
    expect(text).toContain('補習')
    expect(text).toContain('ほしゅう')
    expect(text).toContain('今日の補習、サボる。')
    expect(text).toContain('书签')
    expect(text).toContain('shiori')
    expect(text.split('\n').find((line) => line.startsWith('補習'))?.split('\t')).toHaveLength(7)
  })
})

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
        note: '学校里的说法',
        source: '朝の駅で手紙を書いた。',
        deck: '书签',
      },
    ])
    expect(text).toContain('#separator:tab')
    expect(text).toContain('補習')
    expect(text).toContain('ほしゅう')
    expect(text).toContain('今日の補習、サボる。')
    expect(text).toContain('学校里的说法')
    expect(text).toContain('朝の駅で手紙を書いた。')
    expect(text).toContain('书签')
    expect(text).toContain('shiori')
    const cells = text.split('\n').find((line) => line.startsWith('補習'))?.split('\t')
    expect(cells).toHaveLength(9)
    expect(cells?.[1]).toBe('ほしゅう')
    expect(cells?.[2]).toBe('课外补习')
    expect(cells?.[5]).toBe('学校里的说法')
    expect(cells?.[6]).toBe('朝の駅で手紙を書いた。')
    expect(toAnkiTsv([])).toContain('#separator:tab')
    expect(toAnkiTsv([]).endsWith('\n')).toBe(true)
  })
})

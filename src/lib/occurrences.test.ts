import { describe, expect, it } from 'vitest'
import { elsewhereLabel, elsewhereMoreLabel, otherOccurrences, visibleOccurrences } from './occurrences.ts'

const lines = [
  { speaker: '小春', text: '私は食べる。' },
  { speaker: '透', text: 'もう食べたよ。' },
  { speaker: '小春', text: '窓を開ける。' },
  { speaker: '葵', text: '私は食べる。' },
  { speaker: '透', text: 'また食べる。' },
]

const tokens = [
  [{ lemma: '食べる' }],
  [{ lemma: '食べる' }],
  [{ lemma: '窓' }],
  [{ lemma: '食べる' }],
  [{ lemma: '食べる' }, { lemma: '食べる' }],
]

describe('other occurrences in the manuscript', () => {
  it('matches the dictionary form, skips this line, and does not repeat the same sentence', () => {
    const hits = otherOccurrences(lines, tokens, '食べる', 0)
    expect(hits.map((hit) => hit.line)).toEqual([1, 4])
    expect(hits[0]).toMatchObject({ speaker: '透', text: 'もう食べたよ。' })
    expect(hits[1]?.text).toBe('また食べる。')
    expect(otherOccurrences(lines, tokens, '窓', 2)).toEqual([])
    expect(otherOccurrences(lines, tokens, '  ', 0)).toEqual([])
    expect(elsewhereLabel(hits.length)).toBe('本稿还出现于（2 处）')
    expect(elsewhereMoreLabel(4)).toBe('展开其余 4 处')
    const many = otherOccurrences(
      [...lines, { speaker: '蓮', text: '食べてみる。' }, { speaker: '葵', text: '食べたい。' }],
      [...tokens, [{ lemma: '食べる' }], [{ lemma: '食べる' }]],
      '食べる',
      0,
    )
    expect(visibleOccurrences(many, false)).toHaveLength(3)
    expect(visibleOccurrences(many, true)).toHaveLength(many.length)
  })
})

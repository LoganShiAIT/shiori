import { describe, expect, it } from 'vitest'
import {
  elsewhereLabel,
  elsewhereMoreLabel,
  otherManuscriptLabel,
  otherManuscriptMoreLabel,
  otherManuscripts,
  otherOccurrences,
  sentenceDigest,
  visibleOccurrences,
} from './occurrences.ts'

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

  it('lists one example from each other manuscript and skips this one', () => {
    const books = [
      {
        id: 'art',
        title: '図工室の窓',
        lines: [{ speaker: '透', text: 'この空の色。' }],
        tokens: [[{ lemma: '空', surface: '空', reading: 'ソラ' }]],
      },
      {
        id: 'train',
        title: '終電のホーム',
        lines: [
          { speaker: '澪', text: 'ホームで空を見ること。' },
          { speaker: '澪', text: '空を見ること。' },
        ],
        tokens: [[{ lemma: '空', surface: '空', reading: 'そら' }], [{ lemma: '見る', surface: '見', reading: 'み' }]],
      },
      {
        id: 'books',
        title: '古本屋',
        lines: [{ speaker: '', text: '静かな二階。' }],
        tokens: [[{ lemma: '静か', surface: '静か', reading: 'しずか' }]],
      },
    ]
    const hits = otherManuscripts(books, 'art', { lemma: '空', surface: '空', reading: 'そら' })
    expect(hits).toEqual([
      {
        scriptId: 'train',
        title: '終電のホーム',
        count: 1,
        line: 0,
        speaker: '澪',
        text: 'ホームで空を見ること。',
      },
    ])
    expect(otherManuscripts(books, 'train', { lemma: '空', surface: '空', reading: 'そら' })[0]?.scriptId).toBe('art')
    expect(otherManuscriptLabel(hits.length)).toBe('其他原稿（1）')
    expect(otherManuscriptMoreLabel(2)).toBe('更多 2 篇')
    expect(sentenceDigest('あ'.repeat(50))).toBe(`${'あ'.repeat(42)}…`)
    expect(visibleOccurrences(hits, false)).toHaveLength(1)
    const manyBooks = [0, 1, 2, 3].map((index) => ({
      id: `book-${index}`,
      title: `稿${index}`,
      lines: [{ text: '空。' }],
      tokens: [[{ lemma: '空', surface: '空', reading: 'そら' }]],
    }))
    const many = otherManuscripts(manyBooks, 'none', { lemma: '空' })
    expect(visibleOccurrences(many, false)).toHaveLength(3)
    expect(otherManuscriptMoreLabel(many.length - 3)).toBe('更多 1 篇')
  })
})

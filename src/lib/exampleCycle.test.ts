import { describe, expect, it } from 'vitest'
import { CYCLE_LABEL, cycleExamples, nextCycle, showCycle } from './exampleCycle.ts'
import type { ManuscriptBook } from './occurrences.ts'

const books: ManuscriptBook[] = [
  {
    id: 'art',
    title: '図工室の窓',
    lines: [
      { text: 'うん。この空の色が、どうしても混ぜられなくて。', speaker: '透' },
      { text: '透が描きたい空を、私も見てみたいだけ。', speaker: '小春' },
    ],
    tokens: [[{ lemma: '空', surface: '空', reading: 'そら' }], [{ lemma: '空', surface: '空', reading: 'そら' }]],
  },
  {
    id: 'train',
    title: '終電のホーム',
    lines: [{ text: 'たまにこのホームで空を見ること。', speaker: '澪' }],
    tokens: [[{ lemma: '空', surface: '空', reading: 'そら' }]],
  },
]

describe('example cycle', () => {
  it('walks the other sentences and comes back to the saved one', () => {
    const turns = cycleExamples(
      {
        lemma: '空',
        surface: '空',
        reading: 'そら',
        sentence: 'うん。この空の色が、どうしても混ぜられなくて。',
        speaker: '透',
        scriptId: 'art',
        scriptTitle: '図工室の窓',
        lineIndex: 0,
      },
      books,
    )
    expect(showCycle(turns)).toBe(true)
    expect(turns.map((item) => item.speaker)).toEqual(['透', '小春', '澪'])
    expect(turns[2]?.title).toBe('終電のホーム')
    expect(turns[2]?.text).toBe('たまにこのホームで空を見ること。')
    expect(turns[0]?.origin).toBe(true)
    let at = 0
    at = nextCycle(at, turns.length)
    expect(turns[at]?.speaker).toBe('小春')
    at = nextCycle(at, turns.length)
    expect(turns[at]?.speaker).toBe('澪')
    at = nextCycle(at, turns.length)
    expect(at).toBe(0)
    expect(turns[at]?.text).toContain('この空の色')
    expect(CYCLE_LABEL).toBe('换一句')
    expect(showCycle(turns.slice(0, 1))).toBe(false)
    expect(nextCycle(0, 1)).toBe(0)
  })
})

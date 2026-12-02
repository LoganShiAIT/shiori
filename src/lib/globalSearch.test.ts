import { describe, expect, it } from 'vitest'
import { searchAllManuscripts, searchDigest, searchMoreLabel, visibleSearchHits, SEARCH_MISS } from './globalSearch.ts'

const lines = [
  {
    scriptId: 'art',
    title: '図工室の窓',
    line: 2,
    speaker: '透',
    text: 'うん。この空の色が、どうしても混ぜられなくて。',
    reading: 'そら いろ',
    translation: '这天空的颜色',
  },
  {
    scriptId: 'train',
    title: '終電のホーム',
    line: 8,
    speaker: '澪',
    text: 'たまにこのホームで空を見ること。',
    reading: 'そら',
    translation: '',
  },
  {
    scriptId: 'books',
    title: '古本屋',
    line: 0,
    speaker: '',
    text: '静かな二階。',
    reading: 'しずか',
    translation: '安静的二楼',
  },
]

describe('global manuscript search', () => {
  it('matches the sentence, the reading, and a stored translation', () => {
    expect(searchAllManuscripts(lines, '   ')).toEqual([])
    expect(searchAllManuscripts(lines, '空').map((hit) => hit.scriptId)).toEqual(['art', 'train'])
    expect(searchAllManuscripts(lines, 'ソラ').map((hit) => hit.scriptId)).toEqual(['art', 'train'])
    expect(searchAllManuscripts([{ ...lines[0], text: 'まだいるの。' }], 'ﾏﾀﾞ').map((hit) => hit.text)).toEqual(['まだいるの。'])
    expect(searchAllManuscripts(lines, '天空').map((hit) => hit.title)).toEqual(['図工室の窓'])
    expect(searchAllManuscripts(lines, '澪')[0]).toMatchObject({ speaker: '澪', line: 8 })
    expect(searchAllManuscripts(lines, '没有这个词')).toEqual([])
    expect(SEARCH_MISS).toBe('没有找到')
  })

  it('keeps the query inside a short summary and pages after twenty', () => {
    const digest = searchDigest(`前${'あ'.repeat(40)}空${'い'.repeat(40)}`, '空', 12)
    expect(digest.text.includes('空')).toBe(true)
    expect(digest.text.startsWith('…') || digest.text.endsWith('…')).toBe(true)
    expect(digest.text.slice(digest.start, digest.end)).toBe('空')
    const many = Array.from({ length: 23 }, (_, line) => ({
      scriptId: 'art',
      title: '図工室の窓',
      line,
      speaker: '',
      text: `空 ${line}`,
      reading: '',
      translation: '',
    }))
    const hits = searchAllManuscripts(many, '空')
    expect(visibleSearchHits(hits, false)).toHaveLength(20)
    expect(searchMoreLabel(hits.length - 20)).toBe('更多 3 条')
    expect(visibleSearchHits(hits, true)).toHaveLength(23)
  })
})

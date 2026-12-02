import { describe, expect, it } from 'vitest'
import { memoryStore } from './aiExplain.ts'
import {
  BOOKMARK_EMPTY,
  filterActive,
  filterCountLabel,
  filterManuscript,
  filterMissLabel,
  lineHasFreshWord,
  forgetLine,
  loadMarks,
  manuscriptSpeakers,
  markedLine,
  rememberLine,
  resumeLabel,
  saveMarks,
  usableMark,
} from './reading.ts'

const lines = [
  { type: 'direction', text: '（放課後。窓の外。）' },
  { type: 'speech', speaker: '小春', text: 'まだいるの。' },
  { type: 'speech', speaker: '透', text: 'この空の色が、どうしても混ぜられなくて。' },
  { type: 'speech', speaker: 'Kei', text: 'Rain again.' },
  { type: 'speech', speaker: '小春', text: '青に白を足すと、すぐ灰色になっちゃう。' },
]

describe('manuscript search', () => {
  it('finds a line by dialogue or speaker, ignoring case', () => {
    expect(filterManuscript(lines, '空', null)).toEqual([2])
    expect(filterManuscript(lines, '窓', null)).toEqual([0])
    expect(filterManuscript(lines, '小春', null)).toEqual([1, 4])
    expect(filterManuscript(lines, 'kei', null)).toEqual([3])
    expect(filterManuscript(lines, 'RAIN', null)).toEqual([3])
    expect(filterManuscript(lines, '   ', null)).toEqual([0, 1, 2, 3, 4])
  })

  it('lists speakers in order and filters to one of them', () => {
    expect(manuscriptSpeakers(lines)).toEqual(['小春', '透', 'Kei'])
    expect(manuscriptSpeakers([{ type: 'speech', speaker: '透', text: 'うん。' }])).toEqual(['透'])
    expect(manuscriptSpeakers([{ type: 'direction', text: '（夜。）' }])).toEqual([])
    expect(filterManuscript(lines, '', '透')).toEqual([2])
    expect(filterManuscript(lines, '', '小春')).toEqual([1, 4])
    expect(filterManuscript(lines, '空', '透')).toEqual([2])
    expect(filterManuscript(lines, '空', '小春')).toEqual([])
    expect(filterManuscript(lines, '', '透')).not.toContain(0)
  })

  it('counts a combined filter and names an empty result', () => {
    const shown = filterManuscript(lines, '色', '透')
    expect(filterActive('色', '透')).toBe(true)
    expect(filterActive('  ', null)).toBe(false)
    expect(filterCountLabel(shown.length, lines.length)).toBe('1 / 5 句')
    expect(filterCountLabel(3, 12)).toBe('3 / 12 句')
    expect(filterMissLabel(0, true)).toBe('没有这句。')
    expect(filterMissLabel(0, false)).toBeNull()
    expect(filterMissLabel(2, true)).toBeNull()
  })

  it('keeps unknown sentences and the bookmark, and stacks with search', () => {
    const fresh = [
      lineHasFreshWord([{ lemma: '窓', clickable: true, pos: '名詞' }], new Set()),
      lineHasFreshWord(
        [
          { lemma: 'の', clickable: true, pos: '助詞' },
          { lemma: '。', clickable: false, pos: '記号' },
        ],
        new Set(),
      ),
      lineHasFreshWord([{ lemma: '空', clickable: true, pos: '名詞' }], new Set(['空'])),
      false,
      lineHasFreshWord([{ lemma: '青', clickable: true, pos: '名詞' }], new Set()),
    ]
    expect(fresh[0]).toBe(true)
    expect(fresh[1]).toBe(false)
    expect(fresh[2]).toBe(false)
    expect(filterManuscript(lines, '', null, 'unknown', null, fresh)).toEqual([0, 4])
    expect(filterManuscript(lines, '青', null, 'unknown', null, fresh)).toEqual([4])
    expect(filterManuscript(lines, '', '小春', 'unknown', null, fresh)).toEqual([4])
    expect(filterManuscript(lines, '', null, 'mark', null, fresh)).toEqual([])
    expect(filterManuscript(lines, '', null, 'mark', 2, fresh)).toEqual([2])
    expect(filterManuscript(lines, '青', null, 'mark', 2, fresh)).toEqual([])
    expect(filterActive('', null, 'unknown')).toBe(true)
    expect(filterActive('  ', null)).toBe(false)
    expect(BOOKMARK_EMPTY).toBe('这篇还没有书签')
  })
})

describe('reading marks', () => {
  it('stores a line by manuscript id, overwrites it, and drops it when the manuscript goes', () => {
    const store = memoryStore()
    expect(loadMarks(store)).toEqual({})
    expect(loadMarks(null)).toEqual({})
    const first = rememberLine({}, 'art-room', 2)
    saveMarks(store, first)
    expect(markedLine(loadMarks(store), 'art-room')).toBe(2)
    expect(resumeLabel(2)).toBe('续读第 3 句')
    const again = rememberLine(loadMarks(store), 'art-room', 8)
    saveMarks(store, again)
    expect(loadMarks(store)).toEqual({ 'art-room': 8 })
    const other = rememberLine(loadMarks(store), 'last-train', 1)
    saveMarks(store, other)
    const gone = forgetLine(loadMarks(store), 'art-room')
    saveMarks(store, gone)
    expect(loadMarks(store)).toEqual({ 'last-train': 1 })
    expect(markedLine(loadMarks(store), 'art-room')).toBeNull()
    expect(usableMark(1, 4)).toBe(1)
    expect(usableMark(4, 4)).toBeNull()
    expect(usableMark(-1, 4)).toBeNull()
    store.setItem('shiori.marks', '{"art-room":1.5," ":2,"ok":-3}')
    expect(loadMarks(store)).toEqual({})
  })
})

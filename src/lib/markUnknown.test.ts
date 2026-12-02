import { describe, expect, it } from 'vitest'
import { memoryStore } from './aiExplain.ts'
import {
  loadMarkUnknown,
  markUnknownClass,
  normalizeMarkUnknown,
  saveMarkUnknown,
  wordMark,
  wordMarkClass,
} from './markUnknown.ts'

const noun = { surface: '窓', lemma: '窓', reading: 'まど', pos: '名詞', posDetail: '一般', clickable: true }
const verb = { surface: '食べた', lemma: '食べる', reading: 'たべた', pos: '動詞', posDetail: '自立', clickable: true }
const particle = { surface: 'は', lemma: 'は', reading: 'は', pos: '助詞', posDetail: '係助詞', clickable: true }
const mark = { surface: '。', lemma: '。', reading: '', pos: '記号', clickable: false }

describe('mark unknown words', () => {
  it('stays off until it is saved', () => {
    const store = memoryStore()
    expect(loadMarkUnknown(store)).toBe(false)
    expect(loadMarkUnknown(null)).toBe(false)
    expect(markUnknownClass(false)).toBeUndefined()
    expect(saveMarkUnknown(store, true)).toBe(true)
    expect(loadMarkUnknown(store)).toBe(true)
    expect(markUnknownClass(true)).toBe('is-marking')
    store.setItem('shiori.markUnknown', 'maybe')
    expect(normalizeMarkUnknown('maybe')).toBe(false)
    expect(loadMarkUnknown(store)).toBe(false)
  })

  it('dots a fresh word, rules a deck word, and leaves known words and particles bare', () => {
    const saved = new Set(['食べる'])
    const known = new Set(['空'])
    expect(wordMark(noun, saved, known)).toBe('fresh')
    expect(wordMark(verb, saved, known)).toBe('decked')
    expect(wordMark({ ...noun, lemma: '空', surface: '空' }, saved, known)).toBe('none')
    expect(wordMark(particle, saved, known)).toBe('none')
    expect(wordMark(mark, saved, known)).toBe('none')
    expect(wordMarkClass('fresh', true)).toBe('is-fresh')
    expect(wordMarkClass('decked', true)).toBe('is-decked')
    expect(wordMarkClass('fresh', false)).toBeUndefined()
    expect(wordMarkClass('none', true)).toBeUndefined()
  })
})

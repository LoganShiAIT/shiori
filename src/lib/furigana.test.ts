import { describe, expect, it } from 'vitest'
import { alignFurigana, toHiraganaReading } from './furigana.ts'

describe('toHiraganaReading', () => {
  it('turns kuromoji katakana into hiragana', () => {
    expect(toHiraganaReading('ホシュウ')).toBe('ほしゅう')
    expect(toHiraganaReading('ページ')).toBe('ぺーじ')
    expect(toHiraganaReading('*')).toBe('')
  })
})

describe('alignFurigana', () => {
  it('puts the whole reading on a kanji word', () => {
    expect(alignFurigana('今日', 'きょう')).toEqual([{ text: '今日', ruby: 'きょう' }])
    expect(alignFurigana('頁', 'ぺーじ')).toEqual([{ text: '頁', ruby: 'ぺーじ' }])
  })

  it('keeps okurigana outside the ruby', () => {
    expect(alignFurigana('食べた', 'たべた')).toEqual([
      { text: '食', ruby: 'た' },
      { text: 'べた' },
    ])
    expect(alignFurigana('行って', 'いって')).toEqual([
      { text: '行', ruby: 'い' },
      { text: 'って' },
    ])
    expect(alignFurigana('取り替える', 'とりかえる')).toEqual([
      { text: '取', ruby: 'と' },
      { text: 'り' },
      { text: '替', ruby: 'か' },
      { text: 'える' },
    ])
  })

  it('splits a particle that kuromoji glued to a kanji word', () => {
    expect(alignFurigana('本当は', 'ほんとうは')).toEqual([
      { text: '本当', ruby: 'ほんとう' },
      { text: 'は' },
    ])
  })

  it('reads ヶ as か in counters', () => {
    expect(alignFurigana('ヶ月', 'かげつ')).toEqual([{ text: 'ヶ' }, { text: '月', ruby: 'げつ' }])
  })

  it('leaves kana without ruby', () => {
    expect(alignFurigana('する', 'する')).toEqual([{ text: 'する' }])
    expect(alignFurigana('ホーム', 'ホーム')).toEqual([{ text: 'ホーム' }])
  })
})

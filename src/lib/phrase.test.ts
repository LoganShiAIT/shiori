import { describe, expect, it } from 'vitest'
import { phraseSlice, stripRubyMarkup } from './phrase.ts'

describe('phrase selection', () => {
  it('drops furigana and keeps the written words', () => {
    expect(stripRubyMarkup('<ruby>窓<rt>まど</rt></ruby>の<ruby>外<rt>そと</rt></ruby>')).toBe('窓の外')
    expect(stripRubyMarkup('まだ<rt>いる</rt>の')).toBe('まだの')
  })

  it('joins the readings of a continuous span and ignores a single word', () => {
    const tokens = [
      { surface: '窓', reading: 'まど' },
      { surface: 'の', reading: 'の' },
      { surface: '外', reading: 'そと' },
      { surface: 'は', reading: 'は' },
    ]
    const line = '窓の外は'
    const start = line.indexOf('窓の外')
    const slice = phraseSlice(tokens, start, start + '窓の外'.length)
    expect(slice).toEqual({ text: '窓の外', reading: 'まどのそと', start, end: start + '窓の外'.length })
    expect(phraseSlice(tokens, 0, 1)).toBeNull()
    expect(phraseSlice(tokens, 0, 0)).toBeNull()
  })

  it('refuses a span shorter than 2 or longer than 24 characters', () => {
    const tokens = [
      { surface: 'あ', reading: 'あ' },
      { surface: 'い', reading: 'い' },
    ]
    const long = '窓の外は薄い雲がまだ残っている静かな部屋の中で'
    expect(phraseSlice([{ surface: long, reading: 'まど' }, { surface: 'です', reading: 'です' }], 0, long.length + 2)).toBeNull()
    expect(phraseSlice(tokens, 0, 2)?.text).toBe('あい')
  })
})

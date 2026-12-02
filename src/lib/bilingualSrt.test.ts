import { describe, expect, it } from 'vitest'
import { glossToggleLabel, isChineseReference, showReference, splitCue } from './bilingualSrt.ts'
import { parseScript, referenceGlosses } from './parseScript.ts'

const bilingual = [
  '1',
  '00:00:01,000 --> 00:00:04,000',
  '【小春】まだ、雨が降っている。',
  '还在下雨。',
  '',
  '2',
  '00:00:04,500 --> 00:00:08,000',
  '透「窓の外は、白い。」',
  '透：窗外是白的。',
  '',
].join('\n')

const japaneseOnly = [
  '1',
  '00:00:01,000 --> 00:00:04,000',
  'まだ、雨が降っている。',
  '',
  '2',
  '00:00:04,500 --> 00:00:08,000',
  '【小春】ここにいるよ。',
  '',
  '3',
  '00:00:09,000 --> 00:00:12,000',
  '窓の外は白い。',
  '一緒にいよ。',
  '',
].join('\n')

describe('bilingual srt', () => {
  it('keeps the Japanese line and stores the Chinese reference', () => {
    expect(isChineseReference('还在下雨。')).toBe(true)
    expect(isChineseReference('【小春】')).toBe(false)
    expect(isChineseReference('まだ、雨が降っている。')).toBe(false)
    expect(splitCue(['【小春】まだ、雨が降っている。', '还在下雨。'])).toEqual({
      keep: ['【小春】まだ、雨が降っている。'],
      translation: '还在下雨。',
    })
    expect(parseScript(bilingual)).toEqual([
      { type: 'speech', speaker: '小春', text: 'まだ、雨が降っている。' },
      { type: 'speech', speaker: '透', text: '窓の外は、白い。' },
    ])
    expect(referenceGlosses(bilingual)).toEqual([
      { index: 0, text: 'まだ、雨が降っている。', translation: '还在下雨。' },
      { index: 1, text: '窓の外は、白い。', translation: '透：窗外是白的。' },
    ])
  })

  it('does not split a Japanese-only subtitle', () => {
    expect(splitCue(['窓の外は白い。', '一緒にいよ。']).translation).toBeNull()
    expect(parseScript(japaneseOnly)).toEqual([
      { type: 'prose', text: 'まだ、雨が降っている。' },
      { type: 'speech', speaker: '小春', text: 'ここにいるよ。' },
      { type: 'prose', text: '窓の外は白い。' },
      { type: 'prose', text: '一緒にいよ。' },
    ])
    expect(referenceGlosses(japaneseOnly)).toEqual([])
  })

  it('shows every stored line together, and still lets one line stay hidden', () => {
    expect(glossToggleLabel(false)).toBe('显译文')
    expect(glossToggleLabel(true)).toBe('藏译文')
    const stored = { text: '还在下雨。', hidden: true }
    expect(showReference(stored, false)).toBe(false)
    expect(showReference(stored, true)).toBe(true)
    expect(showReference({ text: '还在下雨。', hidden: true, userHid: true }, true)).toBe(false)
    expect(showReference({ text: '我在这里。', hidden: false }, false)).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'
import { parseScript } from './parseScript.ts'

describe('parseScript', () => {
  it('splits stage directions and named lines', () => {
    const lines = parseScript('（雨が降っている。）\n春：まだいるの。\nただの地の文。\n')
    expect(lines).toEqual([
      { type: 'direction', text: '（雨が降っている。）' },
      { type: 'speech', speaker: '春', text: 'まだいるの。' },
      { type: 'prose', text: 'ただの地の文。' },
    ])
  })

  it('accepts halfwidth colons', () => {
    expect(parseScript('Kei: 明日、帰る。')).toEqual([{ type: 'speech', speaker: 'Kei', text: '明日、帰る。' }])
  })

  it('reads bracket, quote, and colon speakers', () => {
    expect(parseScript('【小春】まだ、雨が降っている。')).toEqual([
      { type: 'speech', speaker: '小春', text: 'まだ、雨が降っている。' },
    ])
    expect(parseScript('【小春】「こんにちは。」')).toEqual([{ type: 'speech', speaker: '小春', text: 'こんにちは。' }])
    expect(parseScript('小春「まだ、雨が降っている。」')).toEqual([
      { type: 'speech', speaker: '小春', text: 'まだ、雨が降っている。' },
    ])
    expect(parseScript('小春：ここにいよ。')).toEqual([{ type: 'speech', speaker: '小春', text: 'ここにいよ。' }])
    expect(parseScript('小春: ここにいよ。')).toEqual([{ type: 'speech', speaker: '小春', text: 'ここにいよ。' }])
  })

  it('joins a name on its own line with the next sentence', () => {
    expect(parseScript('【小春】\nまだ、雨が降っている。\n透：\n窓の外は白い。')).toEqual([
      { type: 'speech', speaker: '小春', text: 'まだ、雨が降っている。' },
      { type: 'speech', speaker: '透', text: '窓の外は白い。' },
    ])
  })

  it('strips .srt numbers, timestamps, and cue tags, and keeps a bare number outside subtitles', () => {
    const srt = [
      '1',
      '00:01:23,456 --> 00:01:26,789',
      'まだ、雨が降っている。',
      '',
      '2',
      '00:01:27.000 --> 00:01:30.000 position:50%',
      '【小春】ここにいるよ。',
      '',
      '3',
      '00:01:31,000 --> 00:01:33,000',
      '<i>窓の外は白い。</i>',
      '{\\an8}一緒にいよ。',
    ].join('\n')
    expect(parseScript(srt)).toEqual([
      { type: 'prose', text: 'まだ、雨が降っている。' },
      { type: 'speech', speaker: '小春', text: 'ここにいるよ。' },
      { type: 'prose', text: '窓の外は白い。' },
      { type: 'prose', text: '一緒にいよ。' },
    ])
    expect(parseScript('春：一番。\n1\nまだいる。')).toEqual([
      { type: 'speech', speaker: '春', text: '一番。' },
      { type: 'prose', text: '1' },
      { type: 'prose', text: 'まだいる。' },
    ])
  })

  it('drops a leading log stamp before the speaker', () => {
    expect(parseScript('[12:03:21] 【小春】こんにちは。\n[12:03:22.5] 透：おかえり。')).toEqual([
      { type: 'speech', speaker: '小春', text: 'こんにちは。' },
      { type: 'speech', speaker: '透', text: 'おかえり。' },
    ])
  })
})

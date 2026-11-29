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
})

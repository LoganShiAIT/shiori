import { describe, expect, it } from 'vitest'
import { balancedPieces, phraseGroups } from './wrap.ts'

const sentence = 'ずるくなんかない。ただ、透が描きたい空を、私も見てみたいだけ。'

describe('phrase wrap', () => {
  it('keeps 私も見てみたいだけ。 together and does not start a line with 。', () => {
    const pieces = balancedPieces(sentence)
    expect(pieces.at(-1)).toBe('私も見てみたいだけ。')
    expect(pieces.at(-1)).not.toBe('だけ。')
    expect(pieces.at(-1)).not.toBe('け。')
    expect(pieces.every((piece) => !piece.startsWith('。'))).toBe(true)
    expect(pieces.some((piece) => piece.endsWith('を、') || piece.endsWith('ない。'))).toBe(true)
  })

  it('groups tokens the same way for cloze, examples, and manuscript lines', () => {
    const surfaces = [
      'ずるく',
      'なんか',
      'ない',
      '。',
      'ただ',
      '、',
      '透',
      'が',
      '描き',
      'たい',
      '空',
      'を',
      '、',
      '私',
      'も',
      '見て',
      'みたい',
      'だけ',
      '。',
    ]
    const units = phraseGroups(surfaces)
    const last = units.at(-1)
    const lastText = last?.indexes.map((index) => surfaces[index]).join('')
    expect(last?.keep).toBe(true)
    expect(lastText).toBe('私も見てみたいだけ。')
    expect(units.some((unit) => surfaces[unit.indexes[0] ?? 0]?.startsWith('。'))).toBe(false)
    const cloze = balancedPieces('ずるくなんかない。ただ、透が描きたい——を、私も見てみたいだけ。')
    expect(cloze.at(-1)).toBe('私も見てみたいだけ。')
  })
})

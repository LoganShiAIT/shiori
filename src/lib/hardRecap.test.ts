import { describe, expect, it } from 'vitest'
import { dropHardCard, hardRecapCopy, noteHardCard } from './hardRecap.ts'

describe('hard card recap', () => {
  it('keeps again and hard once, drops them on a later good grade, and undoes with Z', () => {
    const again = noteHardCard([], 'window', 'again')
    const both = noteHardCard(again, 'sky', 'hard')
    expect(both).toEqual(['window', 'sky'])
    expect(noteHardCard(both, 'window', 'again')).toEqual(['window', 'sky'])
    expect(noteHardCard(both, 'sky', 'good')).toEqual(['window'])
    const undone = dropHardCard(both, 'window')
    expect(undone).toEqual(['sky'])
    expect(hardRecapCopy(0)).toBeNull()
    expect(hardRecapCopy(undone.length)).toEqual({
      line: '本轮有 1 张评了重来或困难',
      action: '把这 1 张再过一遍',
    })
    expect(hardRecapCopy(2)?.action).toBe('把这 2 张再过一遍')
  })
})
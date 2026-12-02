import { describe, expect, it } from 'vitest'
import { duplicateGroups, duplicateLabel, lemmaKey, mergePlan } from './duplicates.ts'

function card(
  id: string,
  lemma: string,
  reps: number,
  stability: number,
  extra: { reading?: string; meaning?: string; note?: string; deckId?: string } = {},
) {
  return {
    id,
    deckId: extra.deckId ?? 'desk',
    lemma,
    reading: extra.reading ?? '',
    meaning: extra.meaning ?? '',
    note: extra.note,
    fsrs: { reps, stability },
  }
}

describe('duplicate words', () => {
  it('groups the same headword inside one deck and ignores a lone card', () => {
    const groups = duplicateGroups(
      [
        card('a', '窓', 1, 0),
        card('b', '窓 ', 4, 2),
        card('c', '空', 2, 1),
        card('d', '窓', 1, 0, { deckId: 'other' }),
      ],
      'desk',
    )
    expect(lemmaKey(' 窓 ')).toBe('窓')
    expect(groups).toHaveLength(1)
    expect(groups[0]?.map((item) => item.id)).toEqual(['a', 'b'])
    expect(duplicateLabel(1)).toBe('重复词 (1 组)')
    expect(duplicateGroups([card('c', '空', 2, 1)], 'desk')).toEqual([])
  })

  it('keeps the more reviewed card and does not drop a distinct note', () => {
    const plan = mergePlan([
      card('young', '窓', 1, 12, { reading: 'まど', meaning: '窗', note: '纸上的' }),
      card('steady', '窓', 6, 3, { reading: 'まど', meaning: '窗户，纸上的那一扇', note: '想画的' }),
      card('same', '窓', 2, 1, { note: '想画的' }),
    ])
    expect(plan).toEqual({
      keepId: 'steady',
      dropIds: ['same', 'young'],
      reading: 'まど',
      meaning: '窗户，纸上的那一扇',
      note: '想画的\n纸上的',
    })
    const tied = mergePlan([
      card('low', '空', 3, 1, { reading: 'そら' }),
      card('high', '空', 3, 9, { reading: 'そらあ' }),
    ])
    expect(tied?.keepId).toBe('high')
    expect(tied?.reading).toBe('そらあ')
  })
})

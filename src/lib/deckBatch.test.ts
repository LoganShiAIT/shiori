import { describe, expect, it } from 'vitest'
import {
  batchLabel,
  batchMoveCards,
  batchRemoveCards,
  batchRemoveConfirm,
  batchSetSuspended,
  pruneBatch,
  withBatchId,
} from './deckBatch.ts'
import { dictImportNote, mergeDictRows, parseDictTsv, userDictTsv, type UserDictEntry } from './userDict.ts'

describe('deck batch', () => {
  const fsrs = { reps: 4, due: '2026-06-01' }
  const cards = [
    { id: 'a', deckId: 'home', lemma: '窓', suspended: false, fsrs },
    { id: 'b', deckId: 'home', lemma: '空', suspended: false, fsrs },
    { id: 'c', deckId: 'trip', lemma: '雨', suspended: true, fsrs },
  ]

  it('moves, shelves, restores, and removes the chosen cards without touching FSRS', () => {
    expect(batchLabel(2)).toBe('已选 2 张')
    expect(batchRemoveConfirm(2)).toBe('确认移出 2 张')
    const selected = withBatchId(withBatchId([], 'a', true), 'b', true)
    expect(pruneBatch(selected, ['a', 'c'])).toEqual(['a'])
    const moved = batchMoveCards(cards, selected, 'trip')
    expect(moved.find((card) => card.id === 'a')?.deckId).toBe('trip')
    expect(moved.find((card) => card.id === 'a')?.fsrs).toBe(fsrs)
    expect(moved.find((card) => card.id === 'c')).toBe(cards[2])
    const held = batchSetSuspended(cards, ['a'], true)
    expect(held.find((card) => card.id === 'a')?.suspended).toBe(true)
    expect(batchSetSuspended(held, ['c'], false).find((card) => card.id === 'c')?.suspended).toBe(false)
    expect(batchRemoveCards(cards, ['b']).map((card) => card.id)).toEqual(['a', 'c'])
  })
})

describe('personal dictionary tsv', () => {
  const now = new Date('2026-05-01T00:00:00.000Z')
  const existing: UserDictEntry[] = [{ term: '窓', reading: 'まど', meaning: '旧窗', updatedAt: '2026-04-01T00:00:00.000Z' }]

  it('reads two or three columns, skips blanks and a header, and merges by surface', () => {
    const rows = parseDictTsv('词\t读音\t释义\n\n窓\tそう\t自定义窗\n小春\tコハル\n\n透\tとおる\t人名\n')
    expect(rows).toEqual([
      { term: '窓', reading: 'そう', meaning: '自定义窗' },
      { term: '小春', reading: 'コハル', meaning: null },
      { term: '透', reading: 'とおる', meaning: '人名' },
    ])
    const merged = mergeDictRows(existing, rows, now)
    expect(merged.imported).toBe(3)
    expect(merged.entries.find((entry) => entry.term === '窓')).toMatchObject({ reading: 'そう', meaning: '自定义窗' })
    const kept = mergeDictRows(existing, [{ term: '窓', reading: 'まど', meaning: null }], now)
    expect(kept.entries.find((entry) => entry.term === '窓')?.meaning).toBe('旧窗')
    expect(kept.entries.find((entry) => entry.term === '窓')?.reading).toBe('まど')
    expect(userDictTsv(merged.entries)).toContain('词\t读音\t释义\n')
    expect(userDictTsv(merged.entries)).toContain('小春\tこはる\t')
    expect(dictImportNote(3)).toBe('已导入 3 条')
    expect(dictImportNote(0)).toBe('没有读到词条。')
    expect(parseDictTsv('表面形\t读音\n蓮\tれん')).toEqual([{ term: '蓮', reading: 'れん', meaning: null }])
  })
})

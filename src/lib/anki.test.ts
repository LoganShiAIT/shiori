import { describe, expect, it } from 'vitest'
import { BACKUP_SUCCESS, TSV_SUCCESS, mergeAnkiRows, parseAnkiTsv, toAnkiTsv } from './anki.ts'
import { dueTodayCount } from './interval.ts'

describe('toAnkiTsv', () => {
  it('writes a tab file Anki can import', () => {
    const text = toAnkiTsv([
      {
        lemma: '補習',
        reading: 'ほしゅう',
        meaning: '课外补习',
        sentence: '今日の補習、サボる。',
        note: '学校里的说法',
        source: '朝の駅で手紙を書いた。',
        deck: '书签',
        suspended: true,
      },
    ])
    expect(text).toContain('#separator:tab')
    expect(text).toContain('補習')
    expect(text).toContain('ほしゅう')
    expect(text).toContain('今日の補習、サボる。')
    expect(text).toContain('学校里的说法')
    expect(text).toContain('朝の駅で手紙を書いた。')
    expect(text).toContain('书签')
    expect(text).toContain('shiori')
    const cells = text.split('\n').find((line) => line.startsWith('補習'))?.split('\t')
    expect(cells).toHaveLength(10)
    expect(cells?.[8]).toBe('1')
    expect(cells?.[1]).toBe('ほしゅう')
    expect(cells?.[2]).toBe('课外补习')
    expect(cells?.[5]).toBe('学校里的说法')
    expect(cells?.[6]).toBe('朝の駅で手紙を書いた。')
    expect(toAnkiTsv([])).toContain('#separator:tab')
    expect(toAnkiTsv([]).endsWith('\n')).toBe(true)
    const parsed = parseAnkiTsv(text)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.rows[0]?.suspended).toBe(true)
    expect(parsed.rows[0]?.note).toBe('学校里的说法')
    const added = mergeAnkiRows([], parsed.rows, 'shiori', new Date('2026-04-02T00:00:00.000Z'))
    expect(added.read).toBe(1)
    expect(added.cards[0]?.suspended).toBe(true)
    expect(added.cards[0]?.fsrs.reps).toBe(0)
    const kept = mergeAnkiRows(
      [{ ...added.cards[0]!, fsrs: { ...added.cards[0]!.fsrs, reps: 4 }, note: '自己的注', meaning: '新释义', suspended: false }],
      [{ ...parsed.rows[0]!, meaning: '旧释义', note: '旧注', suspended: true }],
      'shiori',
      new Date('2026-04-02T00:00:00.000Z'),
    )
    expect(kept.cards[0]?.fsrs.reps).toBe(4)
    expect(kept.cards[0]?.note).toBe('自己的注')
    expect(kept.cards[0]?.meaning).toBe('新释义')
    expect(kept.cards[0]?.suspended).toBe(true)
    expect(kept.read).toBe(1)
    const clock = new Date('2026-04-02T00:00:00.000Z')
    const before = mergeAnkiRows([], [{ lemma: '職員', reading: 'しょくいん', meaning: '职员', sentence: '職員室。', deck: '书签' }], 'shiori', clock)
    const after = mergeAnkiRows(before.cards, [{ lemma: '空', reading: 'そら', meaning: '天空', sentence: 'この空。', deck: '书签' }], 'shiori', clock)
    const addedCard = after.cards.find((card) => card.lemma === '空')
    expect(addedCard?.fsrs.reps).toBe(0)
    expect(dueTodayCount(before.cards, clock)).toBe(1)
    expect(dueTodayCount(after.cards, clock)).toBe(2)
    expect(new Date(addedCard!.fsrs.due).getTime()).toBeLessThanOrEqual(clock.getTime())
  })

  it('names an empty file and a file that is not TSV', () => {
    const empty = parseAnkiTsv('  ')
    const prose = parseAnkiTsv('这不是表格')
    expect(empty.ok).toBe(false)
    expect(prose.ok).toBe(false)
    if (!empty.ok) expect(empty.message).toBe('没有读到卡片。')
    if (!prose.ok) expect(prose.message).toBe('这份文件不是 TSV。')
    expect(TSV_SUCCESS(2)).toBe('已读入 2 张。')
    expect(BACKUP_SUCCESS).toBe('已读入备份。')
  })
})

import { describe, expect, it } from 'vitest'
import { deckDueLabel, isSchedulableDue } from './interval.ts'

describe('deckDueLabel', () => {
  const now = new Date('2026-04-01T00:00:00.000Z')

  it('names a new card, a due card, and a later interval', () => {
    expect(deckDueLabel({ fsrs: { due: now.toISOString(), reps: 0 } }, now)).toBe('新卡')
    expect(deckDueLabel({ fsrs: { due: now.toISOString(), reps: 2 } }, now)).toBe('今日到期')
    expect(deckDueLabel({ fsrs: { due: '2026-04-01T00:10:00.000Z', reps: 1 } }, now)).toBe('10分后')
    expect(deckDueLabel({ fsrs: { due: '2026-04-04T00:00:00.000Z', reps: 1 } }, now)).toBe('3天后')
    expect(deckDueLabel({ suspended: true, fsrs: { due: now.toISOString(), reps: 2 } }, now)).toBe('已搁置')
    expect(isSchedulableDue({ suspended: true, fsrs: { due: now.toISOString() } }, now)).toBe(false)
    expect(isSchedulableDue({ fsrs: { due: now.toISOString() } }, now)).toBe(true)
    expect(isSchedulableDue({ fsrs: { due: '2026-04-04T00:00:00.000Z' } }, now)).toBe(false)
  })
})

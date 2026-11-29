import { describe, expect, it } from 'vitest'
import { formatInterval } from './interval.ts'
import { emptyFsrs, gradeFsrs, previewFsrs } from './schedule.ts'

const now = new Date('2026-04-01T08:00:00.000Z')

describe('FSRS scheduling', () => {
  it('orders a new card Again < Hard < Good < Easy', () => {
    const card = emptyFsrs(now)
    const preview = previewFsrs(card, now)
    expect(preview.again.getTime()).toBeLessThan(preview.hard.getTime())
    expect(preview.hard.getTime()).toBeLessThan(preview.good.getTime())
    expect(preview.good.getTime()).toBeLessThan(preview.easy.getTime())
  })

  it('grows the interval across successful reviews', () => {
    let card = emptyFsrs(now)
    let at = now
    const gaps: number[] = []
    for (let step = 0; step < 4; step += 1) {
      card = gradeFsrs(card, 'good', at)
      gaps.push(new Date(card.due).getTime() - at.getTime())
      at = new Date(card.due)
    }
    expect(card.reps).toBe(4)
    expect(card.lapses).toBe(0)
    expect(gaps[3]).toBeGreaterThan(gaps[0]!)
    expect(card.scheduled_days).toBeGreaterThan(0)
  })

  it('counts a lapse when Again follows a review', () => {
    let card = emptyFsrs(now)
    card = gradeFsrs(card, 'easy', now)
    const reviewed = new Date(card.due)
    card = gradeFsrs(card, 'good', reviewed)
    const before = card.lapses
    const forgotten = gradeFsrs(card, 'again', new Date(card.due))
    expect(forgotten.lapses).toBeGreaterThan(before)
    expect(new Date(forgotten.due).getTime()).toBeLessThan(new Date(card.due).getTime() + 24 * 60 * 60 * 1000)
  })

  it('labels short intervals in minutes', () => {
    const later = new Date(now.getTime() + 10 * 60 * 1000)
    expect(formatInterval(now, later)).toBe('10分')
    expect(formatInterval(now, new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000))).toBe('3天')
  })
})

import { describe, expect, it } from 'vitest'
import { memoryStore } from './aiExplain.ts'
import {
  inferToday,
  loadToday,
  mergeToday,
  noteAdded,
  noteReview,
  saveToday,
  todayLine,
  undoReview,
} from './today.ts'

const now = new Date(2026, 11, 2, 9, 0, 0)
const yesterday = new Date(2026, 11, 1, 9, 0, 0)

describe('today line', () => {
  it('counts reviews and new cards for the local day, and undoes a review', () => {
    const store = memoryStore()
    expect(todayLine(loadToday(store, now), now)).toBe('今日还没有复习')
    const reviewed = saveToday(store, noteReview(noteAdded(null, now), now))
    expect(loadToday(store, now)).toEqual(reviewed)
    expect(todayLine(reviewed, now)).toBe('今日复习 1 张 · 新加 1 张')
    expect(todayLine(undoReview(reviewed, now), now)).toBe('今日复习 0 张 · 新加 1 张')
    expect(todayLine(noteReview({ day: '2026-12-01', reviews: 4, added: 2 }, now), now)).toBe('今日复习 1 张 · 新加 0 张')
    expect(mergeToday({ day: '2026-12-02', reviews: 2, added: 1 }, { day: '2026-12-02', reviews: 1, added: 3 }, now)).toEqual({
      day: '2026-12-02',
      reviews: 2,
      added: 3,
    })
  })

  it('infers a missing daily line from cards made or reviewed today', () => {
    const cards = [
      { createdAt: now.toISOString(), fsrs: { last_review: now.toISOString() } },
      { createdAt: yesterday.toISOString(), fsrs: { last_review: yesterday.toISOString() } },
    ]
    expect(inferToday(cards, now)).toEqual({ day: '2026-12-02', reviews: 1, added: 1 })
    expect(inferToday([], now)).toEqual({ day: '2026-12-02', reviews: 0, added: 0 })
  })
})
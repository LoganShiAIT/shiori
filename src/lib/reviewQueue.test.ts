import { describe, expect, it } from 'vitest'
import { State } from 'ts-fsrs'
import { memoryStore } from './aiExplain.ts'
import {
  DEFAULT_QUEUE_PREFS,
  applyNewCardLimit,
  loadQueuePrefs,
  saveQueuePrefs,
  placeSnoozed,
  shapeQueue,
  snoozeHint,
  snoozeIsLast,
  type QueueCard,
} from './reviewQueue.ts'

function card(id: string, state: number, due: string): QueueCard {
  return { id, createdAt: due, fsrs: { state, due } }
}

describe('review queue preferences', () => {
  it('keeps every due review card and only trims new cards', () => {
    const reviews = [1, 2, 3, 4, 5].map((day) => card(`r${day}`, State.Review, `2026-06-0${day}T00:00:00.000Z`))
    const learning = card('learn', State.Learning, '2026-07-01T00:00:00.000Z')
    const fresh = Array.from({ length: 12 }, (_, index) =>
      card(`n${String(index + 1).padStart(2, '0')}`, State.New, `2026-03-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`),
    )
    const capped = applyNewCardLimit([...fresh].reverse().concat(reviews, [learning]), 10)
    expect(capped.filter((item) => item.id.startsWith('r')).map((item) => item.id)).toEqual(reviews.map((item) => item.id))
    expect(capped.some((item) => item.id === 'learn')).toBe(true)
    expect(capped.filter((item) => item.id.startsWith('n')).map((item) => item.id)).toEqual(fresh.slice(0, 10).map((item) => item.id))
    const ordered = shapeQueue([...fresh, ...reviews], { order: 'due', newLimit: 10, seed: 'paper' })
    expect(ordered.map((item) => item.id)).toEqual([...fresh.slice(0, 10), ...reviews].map((item) => item.id))
  })

  it('shuffles with a stable seed and remembers the choice', () => {
    const cards = [1, 2, 3, 4, 5, 6].map((day) => card(`c${day}`, State.Review, `2026-04-0${day}T00:00:00.000Z`))
    const once = shapeQueue(cards, { order: 'shuffle', newLimit: 'all', seed: 'ink' }).map((item) => item.id)
    const twice = shapeQueue([...cards].reverse(), { order: 'shuffle', newLimit: 'all', seed: 'ink' }).map((item) => item.id)
    expect(twice).toEqual(once)
    expect(once).not.toEqual(cards.map((item) => item.id))
    expect(new Set(once)).toEqual(new Set(cards.map((item) => item.id)))
    const store = memoryStore()
    expect(loadQueuePrefs(store)).toEqual(DEFAULT_QUEUE_PREFS)
    expect(loadQueuePrefs(null).order).toBe('due')
    const saved = saveQueuePrefs(store, { order: 'shuffle', newLimit: 20, seed: 'ink' })
    expect(saved).toEqual({ order: 'shuffle', newLimit: 20, seed: 'ink' })
    expect(loadQueuePrefs(store)).toEqual(saved)
    store.setItem('shiori.reviewQueue', '{"order":"sideways","newLimit":7,"seed":""}')
    expect(loadQueuePrefs(store)).toEqual(DEFAULT_QUEUE_PREFS)
  })

  it('moves a deferred card to the end and parks the last one', () => {
    const queue = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    expect(placeSnoozed(queue, ['a'], []).map((card) => card.id)).toEqual(['b', 'c', 'a'])
    expect(placeSnoozed(queue, ['b'], ['a']).map((card) => card.id)).toEqual(['c', 'b'])
    expect(snoozeIsLast(1, 0, 'due')).toBe(true)
    expect(snoozeIsLast(3, 0, 'due')).toBe(false)
    expect(snoozeIsLast(3, 2, 'all')).toBe(true)
    const now = new Date('2026-04-01T00:00:00.000Z')
    expect(snoozeHint(null, now)).toBe('15分后')
    expect(snoozeHint(new Date('2026-04-01T00:05:00.000Z'), now)).toBe('5分后')
  })
})

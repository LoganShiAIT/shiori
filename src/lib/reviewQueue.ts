import { State } from 'ts-fsrs'
import type { PrefStore } from './reviewPrefs.ts'

export type QueueOrder = 'due' | 'shuffle'

export type NewCardLimit = 'all' | 10 | 20

export type QueuePrefs = {
  order: QueueOrder
  newLimit: NewCardLimit
  seed: string
}

export const DEFAULT_QUEUE_PREFS: QueuePrefs = {
  order: 'due',
  newLimit: 'all',
  seed: 'shiori',
}

const STORAGE_KEY = 'shiori.reviewQueue'

export const NEW_CARD_LIMITS = ['all', 10, 20] as const

export type QueueCard = {
  id: string
  createdAt: string
  fsrs: { state: number; due: string }
}

export function queueOrderLabel(order: QueueOrder): '到期' | '乱序' {
  return order === 'shuffle' ? '乱序' : '到期'
}

export function newLimitLabel(limit: NewCardLimit): '不限' | '10' | '20' {
  if (limit === 10) return '10'
  if (limit === 20) return '20'
  return '不限'
}

export function normalizeQueueOrder(value: unknown): QueueOrder {
  return value === 'shuffle' ? 'shuffle' : 'due'
}

export function normalizeNewLimit(value: unknown): NewCardLimit {
  if (value === 10 || value === '10') return 10
  if (value === 20 || value === '20') return 20
  return 'all'
}

export function freshShuffleSeed(now = Date.now()): string {
  return now.toString(36)
}

export function loadQueuePrefs(store: PrefStore | null): QueuePrefs {
  if (!store) return { ...DEFAULT_QUEUE_PREFS }
  const raw = store.getItem(STORAGE_KEY)
  if (!raw) return { ...DEFAULT_QUEUE_PREFS }
  try {
    const parsed = JSON.parse(raw) as Partial<QueuePrefs>
    const seed = typeof parsed.seed === 'string' && parsed.seed.trim() ? parsed.seed : DEFAULT_QUEUE_PREFS.seed
    return {
      order: normalizeQueueOrder(parsed.order),
      newLimit: normalizeNewLimit(parsed.newLimit),
      seed,
    }
  } catch {
    return { ...DEFAULT_QUEUE_PREFS }
  }
}

export function saveQueuePrefs(store: PrefStore | null, prefs: QueuePrefs): QueuePrefs {
  const next: QueuePrefs = {
    order: normalizeQueueOrder(prefs.order),
    newLimit: normalizeNewLimit(prefs.newLimit),
    seed: prefs.seed.trim() || DEFAULT_QUEUE_PREFS.seed,
  }
  store?.setItem(STORAGE_KEY, JSON.stringify(next))
  return next
}

export function isFreshCard(card: QueueCard): boolean {
  return card.fsrs.state === State.New
}

export function dueOrder<T extends QueueCard>(cards: readonly T[]): T[] {
  return [...cards].sort(
    (a, b) => a.fsrs.due.localeCompare(b.fsrs.due) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  )
}

/** Due review cards stay. Only new cards are cut, and the earliest ones stay. */
export function applyNewCardLimit<T extends QueueCard>(cards: readonly T[], limit: NewCardLimit): T[] {
  if (limit === 'all') return [...cards]
  const ordered = dueOrder(cards)
  const kept: T[] = []
  let fresh = 0
  for (const card of ordered) {
    if (!isFreshCard(card)) {
      kept.push(card)
      continue
    }
    if (fresh >= limit) continue
    fresh += 1
    kept.push(card)
  }
  return kept
}

function shuffleRank(seed: string, id: string): string {
  let hash = 2166136261
  const text = `${seed}\0${id}`
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function stableShuffle<T extends { id: string }>(cards: readonly T[], seed: string): T[] {
  return [...cards].sort((a, b) => shuffleRank(seed, a.id).localeCompare(shuffleRank(seed, b.id)) || a.id.localeCompare(b.id))
}

export function shapeQueue<T extends QueueCard>(cards: readonly T[], prefs: QueuePrefs): T[] {
  const limited = applyNewCardLimit(cards, prefs.newLimit)
  if (prefs.order === 'shuffle') return stableShuffle(limited, prefs.seed)
  return dueOrder(limited)
}

export const SNOOZE_MS = 15 * 60 * 1000

/** Deferred cards sit at the end. Parked cards leave this round. */
export function placeSnoozed<T extends { id: string }>(
  queue: readonly T[],
  snoozed: readonly string[],
  parked: readonly string[],
): T[] {
  const held = new Set(parked)
  const deferred = new Set(snoozed.filter((id) => !held.has(id)))
  const head = queue.filter((card) => !held.has(card.id) && !deferred.has(card.id))
  const tail = snoozed.flatMap((id) => {
    if (!deferred.has(id)) return []
    const card = queue.find((item) => item.id === id)
    return card ? [card] : []
  })
  return [...head, ...tail]
}

export function snoozeIsLast(length: number, index: number, scope: 'due' | 'all'): boolean {
  if (length <= 1) return true
  return scope === 'all' && index >= length - 1
}

/** The deferred card shows up in about fifteen minutes, unless something else is sooner. */
export function snoozeHint(soonestOther: Date | null, now: Date): string {
  const snoozeAt = now.getTime() + SNOOZE_MS
  const when = soonestOther && soonestOther.getTime() < snoozeAt ? soonestOther : new Date(snoozeAt)
  const minutes = Math.round((when.getTime() - now.getTime()) / 60_000)
  return `${Math.max(1, minutes)}分后`
}

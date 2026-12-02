export type TodayLog = {
  day: string
  reviews: number
  added: number
}

const TODAY_KEY = 'shiori.today'

type PrefStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function localDay(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const date = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${date}`
}

function countOf(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0
}

export function emptyToday(now: Date): TodayLog {
  return { day: localDay(now), reviews: 0, added: 0 }
}

export function normalizeToday(value: unknown, now: Date): TodayLog {
  if (!value || typeof value !== 'object') return emptyToday(now)
  const record = value as Partial<TodayLog>
  const day = typeof record.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.day) ? record.day : localDay(now)
  return { day, reviews: countOf(record.reviews), added: countOf(record.added) }
}

export function loadToday(store: PrefStore | null, now = new Date()): TodayLog {
  if (!store) return emptyToday(now)
  try {
    return normalizeToday(JSON.parse(store.getItem(TODAY_KEY) ?? 'null'), now)
  } catch {
    return emptyToday(now)
  }
}

export function saveToday(store: PrefStore | null, log: TodayLog): TodayLog {
  const next = normalizeToday(log, new Date())
  store?.setItem(TODAY_KEY, JSON.stringify(next))
  return next
}

function sameDay(log: TodayLog | null | undefined, now: Date): TodayLog {
  const day = localDay(now)
  if (!log || log.day !== day) return emptyToday(now)
  return log
}

export function noteReview(log: TodayLog | null | undefined, now: Date): TodayLog {
  const current = sameDay(log, now)
  return { ...current, reviews: current.reviews + 1 }
}

export function noteAdded(log: TodayLog | null | undefined, now: Date): TodayLog {
  const current = sameDay(log, now)
  return { ...current, added: current.added + 1 }
}

export function undoReview(log: TodayLog | null | undefined, now: Date): TodayLog {
  const current = sameDay(log, now)
  return { ...current, reviews: Math.max(0, current.reviews - 1) }
}

export function todayLine(log: TodayLog | null | undefined, now: Date): string {
  const current = sameDay(log, now)
  if (current.reviews === 0 && current.added === 0) return '今日还没有复习'
  return `今日复习 ${current.reviews} 张 · 新加 ${current.added} 张`
}

type DatedCard = { createdAt?: string; fsrs?: { last_review?: string } }

function onDay(value: string | undefined, day: string): boolean {
  if (!value) return false
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return false
  return localDay(parsed) === day
}

/** Old backups have no daily line. Cards made or reviewed today still count. */
export function inferToday(cards: readonly DatedCard[], now: Date): TodayLog {
  const day = localDay(now)
  let reviews = 0
  let added = 0
  for (const card of cards) {
    if (onDay(card.createdAt, day)) added += 1
    if (onDay(card.fsrs?.last_review, day)) reviews += 1
  }
  return { day, reviews, added }
}

export function mergeToday(local: TodayLog | null | undefined, incoming: TodayLog | null | undefined, now: Date): TodayLog {
  const day = localDay(now)
  const here = local?.day === day ? local : null
  const there = incoming?.day === day ? incoming : null
  return {
    day,
    reviews: Math.max(here?.reviews ?? 0, there?.reviews ?? 0),
    added: Math.max(here?.added ?? 0, there?.added ?? 0),
  }
}

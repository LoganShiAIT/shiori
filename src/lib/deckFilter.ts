import { State } from 'ts-fsrs'
import { isMasteredFsrs } from './known.ts'
import { isSchedulableDue } from './interval.ts'
import { matchesDeckQuery } from './deckActions.ts'

export type DeckStatus = 'all' | 'due' | 'new' | 'learning' | 'mastered' | 'suspended'

export const DECK_STATUSES: DeckStatus[] = ['all', 'due', 'new', 'learning', 'mastered', 'suspended']

export const DECK_STATUS_LABEL: Record<DeckStatus, string> = {
  all: '全部',
  due: '到期',
  new: '新卡',
  learning: '学习中',
  mastered: '已掌握',
  suspended: '已搁置',
}

export const KNOWN_EMPTY = '还没有手动标熟的词。'

type StatusCard = {
  suspended?: boolean
  fsrs: { due: string; state: number; stability: number; scheduled_days: number }
}

/** 到期 includes anything due. 新卡 / 学习中 / 已掌握 skip shelved cards. */
export function matchesDeckStatus(card: StatusCard, status: DeckStatus, now: Date): boolean {
  if (status === 'all') return true
  if (status === 'suspended') return Boolean(card.suspended)
  if (card.suspended) return false
  if (status === 'due') return isSchedulableDue(card, now)
  if (status === 'new') return card.fsrs.state === State.New
  if (status === 'mastered') return isMasteredFsrs(card.fsrs)
  return card.fsrs.state !== State.New && !isMasteredFsrs(card.fsrs)
}

export function matchesDeckSource(source: string, selected: string | null): boolean {
  if (!selected) return true
  return source === selected
}

/** Blank titles are not a source. Order follows the cards. */
export function deckSourceNames(sources: readonly string[]): string[] {
  const names: string[] = []
  for (const source of sources) {
    const name = source.trim()
    if (name && !names.includes(name)) names.push(name)
  }
  return names
}

export function knownWordsLabel(count: number): string {
  return `已熟词（${count}）`
}

/** Same bar as the 已掌握 filter: a settled review card that is not shelved. */
export function masteredCardCount(
  cards: readonly { deckId: string; suspended?: boolean; fsrs: { state: number; stability: number; scheduled_days: number } }[],
  deckId: string,
): number {
  return cards.filter((card) => card.deckId === deckId && !card.suspended && isMasteredFsrs(card.fsrs)).length
}

export function deckCountLine(total: number, due: number, mastered: number): string {
  const parts = [`${total} 张`]
  if (due > 0) parts.push(`${due} 张到期`)
  if (mastered > 0) parts.push(`${mastered} 张已掌握`)
  return parts.join(' · ')
}

export function listedKnown(words: readonly string[], query: string): string[] {
  const needle = query.trim().toLocaleLowerCase()
  const list = [...words]
  if (!needle) return list
  return list.filter((word) => word.toLocaleLowerCase().includes(needle))
}

export type DeckSort = 'due' | 'added' | 'fragile'

export const DECK_SORTS: DeckSort[] = ['due', 'added', 'fragile']

export const DECK_SORT_LABEL: Record<DeckSort, string> = {
  due: '到期',
  added: '最近加入',
  fragile: '最生疏',
}

type SortableCard = {
  createdAt: string
  fsrs: { due: string; state: number; stability: number; lapses: number; reps: number }
}

/** Reviewed cards that are still easy to forget come first. New cards follow them. */
export function fragileBand(card: SortableCard): number {
  const reviewed = card.fsrs.state !== State.New && card.fsrs.reps > 0
  if (reviewed && (card.fsrs.lapses > 0 || card.fsrs.stability < 21)) return 0
  if (!reviewed) return 1
  return 2
}

export function sortDeckCards<T extends SortableCard>(cards: readonly T[], sort: DeckSort): T[] {
  const next = [...cards]
  if (sort === 'added') {
    next.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.fsrs.due.localeCompare(b.fsrs.due))
    return next
  }
  if (sort === 'fragile') {
    next.sort((a, b) => {
      const band = fragileBand(a) - fragileBand(b)
      if (band !== 0) return band
      if (a.fsrs.stability !== b.fsrs.stability) return a.fsrs.stability - b.fsrs.stability
      if (a.fsrs.lapses !== b.fsrs.lapses) return b.fsrs.lapses - a.fsrs.lapses
      return a.createdAt.localeCompare(b.createdAt)
    })
    return next
  }
  next.sort((a, b) => a.fsrs.due.localeCompare(b.fsrs.due) || a.createdAt.localeCompare(b.createdAt))
  return next
}

export function cardsInDeckView<
  T extends {
    deckId: string
    lemma: string
    reading: string
    meaning: string
    suspended?: boolean
    fsrs: { due: string; state: number; stability: number; scheduled_days: number }
  },
>(cards: readonly T[], deckId: string, query: string, status: DeckStatus, source: string | null, now: Date, titleOf: (card: T) => string): T[] {
  return cards.filter(
    (card) =>
      card.deckId === deckId &&
      matchesDeckQuery(card, query) &&
      matchesDeckStatus(card, status, now) &&
      matchesDeckSource(titleOf(card), source),
  )
}

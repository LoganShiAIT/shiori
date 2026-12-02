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

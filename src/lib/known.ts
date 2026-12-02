import { State } from 'ts-fsrs'
import type { StoredFsrs } from './schedule.ts'

/** A review-state card is known once its stability or interval reaches this many days. */
export const MASTERED_STABILITY_DAYS = 21

export type KnownCard = {
  kind: string
  lemma: string
  fsrs: Pick<StoredFsrs, 'state' | 'stability' | 'scheduled_days'>
}

/** Dictionary form, so 食べた and 食べる share one mark. */
export function knownLemma(value: string): string {
  return value.normalize('NFC').trim()
}

export function normalizeKnownList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  for (const item of value) {
    if (typeof item !== 'string') continue
    const lemma = knownLemma(item)
    if (lemma) seen.add(lemma)
  }
  return [...seen].sort((a, b) => a.localeCompare(b, 'ja'))
}

export function withKnown(lemmas: readonly string[], lemma: string, known: boolean): string[] {
  const next = new Set(normalizeKnownList(lemmas))
  const key = knownLemma(lemma)
  if (!key) return [...next]
  if (known) next.add(key)
  else next.delete(key)
  return [...next].sort((a, b) => a.localeCompare(b, 'ja'))
}

/** Review, and either stability or the scheduled interval has settled. */
export function isMasteredFsrs(fsrs: Pick<StoredFsrs, 'state' | 'stability' | 'scheduled_days'>): boolean {
  if (fsrs.state !== State.Review) return false
  return fsrs.stability >= MASTERED_STABILITY_DAYS || fsrs.scheduled_days >= MASTERED_STABILITY_DAYS
}

export function isMasteredLemma(lemma: string, cards: readonly KnownCard[]): boolean {
  const key = knownLemma(lemma)
  if (!key) return false
  return cards.some((card) => card.kind === 'word' && knownLemma(card.lemma) === key && isMasteredFsrs(card.fsrs))
}

export function knownLemmas(manual: readonly string[], cards: readonly KnownCard[]): Set<string> {
  const known = new Set(normalizeKnownList(manual))
  for (const card of cards) {
    if (card.kind !== 'word' || !isMasteredFsrs(card.fsrs)) continue
    const lemma = knownLemma(card.lemma)
    if (lemma) known.add(lemma)
  }
  return known
}

export function isKnownLemma(lemma: string, manual: readonly string[], cards: readonly KnownCard[]): boolean {
  const key = knownLemma(lemma)
  if (!key) return false
  return knownLemmas(manual, cards).has(key)
}

export function knownButtonLabel(marked: boolean): '标为已熟' | '取消已熟' {
  return marked ? '取消已熟' : '标为已熟'
}

/** One quiet line. Manual marks and a settled card both read as 已熟. */
export function knownStatusLine(status: { manual: boolean; inDeck: boolean; mastered: boolean }): string | null {
  if (status.manual || status.mastered) return '已熟'
  if (status.inDeck) return '已在牌组'
  return null
}

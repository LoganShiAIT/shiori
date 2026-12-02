import { knownLemma } from './known.ts'
import { isVocabToken, type VocabToken } from './vocabIndex.ts'

const STORAGE_KEY = 'shiori.markUnknown'

type PrefStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export type WordMark = 'fresh' | 'decked' | 'none'

export function normalizeMarkUnknown(value: unknown): boolean {
  return value === 'on' || value === true
}

export function loadMarkUnknown(store: PrefStore | null): boolean {
  if (!store) return false
  return normalizeMarkUnknown(store.getItem(STORAGE_KEY))
}

export function saveMarkUnknown(store: PrefStore | null, on: boolean): boolean {
  const next = Boolean(on)
  store?.setItem(STORAGE_KEY, next ? 'on' : 'off')
  return next
}

/** Off leaves the class unset, so the lines stay unmarked. */
export function markUnknownClass(on: boolean): 'is-marking' | undefined {
  return on ? 'is-marking' : undefined
}

/** Content words only. Known words, particles, and punctuation stay bare. */
export function wordMark(token: VocabToken, saved: ReadonlySet<string>, known: ReadonlySet<string>): WordMark {
  if (!isVocabToken(token)) return 'none'
  const lemma = knownLemma(token.lemma || token.surface)
  if (!lemma) return 'none'
  if (known.has(lemma)) return 'none'
  if (saved.has(lemma) || saved.has(token.lemma)) return 'decked'
  return 'fresh'
}

export function wordMarkClass(mark: WordMark, enabled: boolean): 'is-fresh' | 'is-decked' | undefined {
  if (!enabled || mark === 'none') return undefined
  return mark === 'fresh' ? 'is-fresh' : 'is-decked'
}

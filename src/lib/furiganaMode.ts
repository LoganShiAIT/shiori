export type FuriganaMode = 'all' | 'new' | 'off'

export const FURIGANA_MODES: FuriganaMode[] = ['all', 'new', 'off']

export const FURIGANA_LABEL: Record<FuriganaMode, string> = {
  all: '全部',
  new: '生词',
  off: '隐藏',
}

export const DEFAULT_FURIGANA: FuriganaMode = 'all'

export function normalizeFurigana(value: unknown): FuriganaMode {
  if (value === 'all' || value === 'new' || value === 'off') return value
  return DEFAULT_FURIGANA
}

/** 全部 keeps every reading. 生词 keeps furigana only for lemmas not yet in the deck. 隐藏 turns them all off. */
export function showRuby(mode: FuriganaMode, lemma: string, saved: ReadonlySet<string>): boolean {
  if (mode === 'off') return false
  if (mode === 'new') return !saved.has(lemma)
  return true
}

/** The cloze blank never carries a reading. Other words follow the stored 假名 preference. */
export function reviewRuby(
  mark: 'text' | 'blank' | 'skip',
  mode: FuriganaMode,
  lemma: string,
  saved: ReadonlySet<string>,
): boolean {
  if (mark !== 'text') return false
  return showRuby(mode, lemma, saved)
}

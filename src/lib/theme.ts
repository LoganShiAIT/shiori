import type { PrefStore } from './reviewPrefs.ts'

export type PaperTheme = 'day' | 'night'

const STORAGE_KEY = 'shiori.theme'

export function themeLabel(theme: PaperTheme): '夜纸' | '昼纸' {
  return theme === 'night' ? '昼纸' : '夜纸'
}

export function normalizeTheme(value: unknown): PaperTheme {
  return value === 'night' ? 'night' : 'day'
}

export function loadTheme(store: PrefStore | null): PaperTheme {
  if (!store) return 'day'
  return normalizeTheme(store.getItem(STORAGE_KEY))
}

export function saveTheme(store: PrefStore | null, theme: PaperTheme): PaperTheme {
  const next = normalizeTheme(theme)
  store?.setItem(STORAGE_KEY, next)
  return next
}

/** Night sets the attribute. Day removes it, so the daytime sheet is unchanged. */
export function applyTheme(theme: PaperTheme, root: { dataset: { theme?: string } } | null): void {
  if (!root) return
  const next = normalizeTheme(theme)
  if (next === 'night') root.dataset.theme = 'night'
  else delete root.dataset.theme
  if (typeof document === 'undefined') return
  const color = next === 'night' ? '#171614' : '#FCFCF3'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
}

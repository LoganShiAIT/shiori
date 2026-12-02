export const WRITING_MODES = ['horizontal', 'vertical'] as const

export type WritingMode = (typeof WRITING_MODES)[number]

export const WRITING_MODE_LABEL: Record<WritingMode, '横排' | '竖排'> = {
  horizontal: '横排',
  vertical: '竖排',
}

const STORAGE_KEY = 'shiori.writingMode'

type PrefStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function normalizeWritingMode(value: unknown): WritingMode {
  return value === 'vertical' ? 'vertical' : 'horizontal'
}

export function loadWritingMode(store: PrefStore | null): WritingMode {
  if (!store) return 'horizontal'
  return normalizeWritingMode(store.getItem(STORAGE_KEY))
}

export function saveWritingMode(store: PrefStore | null, mode: WritingMode): WritingMode {
  const next = normalizeWritingMode(mode)
  store?.setItem(STORAGE_KEY, next)
  return next
}

/** Horizontal leaves the attribute and class off, so the daytime lines stay as they are. */
export function writingModeAttribute(mode: WritingMode): 'vertical' | undefined {
  return mode === 'vertical' ? 'vertical' : undefined
}

export function writingModeClass(mode: WritingMode): 'is-vertical' | undefined {
  return mode === 'vertical' ? 'is-vertical' : undefined
}

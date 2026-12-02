export const READER_SIZES = ['small', 'medium', 'large'] as const

export type ReaderSize = (typeof READER_SIZES)[number]

export const READER_SIZE_LABEL: Record<ReaderSize, '小' | '中' | '大'> = {
  small: '小',
  medium: '中',
  large: '大',
}

const STORAGE_KEY = 'shiori.readerSize'

type PrefStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function normalizeReaderSize(value: unknown): ReaderSize {
  if (value === 'small' || value === 'medium' || value === 'large') return value
  return 'medium'
}

export function loadReaderSize(store: PrefStore | null): ReaderSize {
  if (!store) return 'medium'
  return normalizeReaderSize(store.getItem(STORAGE_KEY))
}

export function saveReaderSize(store: PrefStore | null, size: ReaderSize): void {
  store?.setItem(STORAGE_KEY, normalizeReaderSize(size))
}

import { describe, expect, it } from 'vitest'
import { loadReaderSize, normalizeReaderSize, saveReaderSize } from './readerSize.ts'

describe('reader size', () => {
  it('defaults to 中 and remembers the chosen size', () => {
    expect(normalizeReaderSize(null)).toBe('medium')
    expect(normalizeReaderSize('huge')).toBe('medium')
    expect(normalizeReaderSize('small')).toBe('small')
    const items = new Map<string, string>()
    const store = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => {
        items.set(key, value)
      },
    }
    expect(loadReaderSize(store)).toBe('medium')
    saveReaderSize(store, 'large')
    expect(loadReaderSize(store)).toBe('large')
    saveReaderSize(store, 'small')
    expect(loadReaderSize(store)).toBe('small')
    expect(loadReaderSize(null)).toBe('medium')
  })
})

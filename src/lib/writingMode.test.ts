import { describe, expect, it } from 'vitest'
import { memoryStore } from './aiExplain.ts'
import {
  loadWritingMode,
  normalizeWritingMode,
  saveWritingMode,
  writingModeAttribute,
  writingModeClass,
} from './writingMode.ts'

describe('writing mode', () => {
  it('stays horizontal unless vertical was saved', () => {
    const store = memoryStore()
    expect(loadWritingMode(store)).toBe('horizontal')
    expect(loadWritingMode(null)).toBe('horizontal')
    expect(writingModeAttribute('horizontal')).toBeUndefined()
    expect(writingModeClass('horizontal')).toBeUndefined()
    expect(saveWritingMode(store, 'vertical')).toBe('vertical')
    expect(loadWritingMode(store)).toBe('vertical')
    expect(writingModeAttribute('vertical')).toBe('vertical')
    expect(writingModeClass('vertical')).toBe('is-vertical')
    store.setItem('shiori.writingMode', 'sideways')
    expect(normalizeWritingMode('sideways')).toBe('horizontal')
    expect(loadWritingMode(store)).toBe('horizontal')
    expect(writingModeAttribute(loadWritingMode(store))).toBeUndefined()
    expect(writingModeClass(loadWritingMode(store))).toBeUndefined()
  })
})
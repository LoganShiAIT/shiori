import { describe, expect, it } from 'vitest'
import { memoryStore } from './aiExplain.ts'
import {
  loadLastSentences,
  loadPins,
  mergeLastSentences,
  mergePins,
  normalizePins,
  orderManuscripts,
  pinLabel,
  rememberSentence,
  saveLastSentences,
  savePins,
  progressLabel,
  showLastSentence,
  togglePin,
} from './manuscriptPlace.ts'

describe('manuscript pins and last sentence', () => {
  const items = [{ id: 'art' }, { id: 'rain' }, { id: 'books' }]

  it('pins to the front without losing the original order, and round-trips', () => {
    const store = memoryStore()
    expect(loadPins(store)).toEqual([])
    expect(pinLabel(false)).toBe('置顶')
    const pinned = togglePin([], 'rain')
    expect(savePins(store, togglePin(pinned, 'books'))).toEqual(['rain', 'books'])
    expect(orderManuscripts(items, loadPins(store))).toEqual([{ id: 'rain' }, { id: 'books' }, { id: 'art' }])
    expect(orderManuscripts(items, togglePin(loadPins(store), 'rain'))).toEqual([{ id: 'books' }, { id: 'art' }, { id: 'rain' }])
    expect(pinLabel(true)).toBe('已置顶')
    expect(normalizePins(['rain', ' rain ', 'rain', ''])).toEqual(['rain'])
    expect(mergePins(['art'], ['books', 'art'])).toEqual(['books', 'art'])
  })

  it('remembers a later sentence and does not offer resume for the first line', () => {
    const store = memoryStore()
    expect(showLastSentence(undefined, 8)).toBe(false)
    expect(showLastSentence(0, 8)).toBe(false)
    const saved = saveLastSentences(store, rememberSentence({}, 'art', 4))
    expect(loadLastSentences(store)).toEqual(saved)
    expect(showLastSentence(saved.art, 8)).toBe(true)
    expect(showLastSentence(saved.art, 4)).toBe(false)
    expect(progressLabel(undefined, [0, 2, 4])).toBe('已至 1 / 3 句')
    expect(progressLabel(2, [0, 2, 4])).toBe('已至 2 / 3 句')
    expect(progressLabel(9, [0, 2, 4])).toBe('已至 1 / 3 句')
    expect(progressLabel(0, [])).toBeNull()
    expect(mergeLastSentences({ art: 2, rain: 1 }, { art: 5 })).toEqual({ art: 5, rain: 1 })
  })
})

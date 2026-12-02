import { describe, expect, it } from 'vitest'
import {
  advanceSession,
  audibleIndexes,
  closeSession,
  openReadSession,
  readButtonLabel,
  readOrder,
  readProgress,
  readStart,
} from './continuousRead.ts'

const lines = [
  { text: '（放課後。）' },
  { text: 'まだいるの。' },
  { text: 'うん。' },
  { text: '   ' },
  { text: '青に白を足す。' },
]

describe('continuous read', () => {
  const visible = [0, 1, 2, 4]

  it('keeps only visible lines that can be spoken, in order', () => {
    expect(audibleIndexes(lines, [0, 1, 3, 4])).toEqual([0, 1, 4])
    expect(readOrder(visible, 2)).toEqual([2, 4])
    expect(readOrder(visible, 0)).toEqual(visible)
    expect(readProgress(visible, 2)).toBe('3 / 4')
    expect(readButtonLabel(false)).toBe('连读')
    expect(readButtonLabel(true)).toBe('停读')
  })

  it('starts at the selected line, then the bookmark, then the first visible line', () => {
    expect(readStart(visible, 2, 0)).toBe(2)
    expect(readStart(visible, 3, 1)).toBe(1)
    expect(readStart(visible, null, 4)).toBe(4)
    expect(readStart(visible, null, null)).toBe(0)
    expect(readStart([], 0, 0)).toBeNull()
    const filtered = openReadSession([1, 4], null, null)
    expect(filtered?.queue).toEqual([1, 4])
    expect(filtered?.current).toBe(1)
  })

  it('advances one visible line at a time and ignores a late end after stop or a manuscript change', () => {
    const opened = openReadSession(visible, 1, 0)
    if (!opened) throw new Error('missing session')
    const next = advanceSession(opened, 1, opened.id)
    expect(next.current).toBe(2)
    expect(readProgress(next.visible, next.current ?? -1)).toBe('3 / 4')
    const done = advanceSession({ ...next, current: 4, queue: readOrder(visible, 4) }, 4, next.id)
    expect(done.current).toBeNull()
    const stopped = closeSession(next)
    expect(stopped.current).toBeNull()
    expect(advanceSession(stopped, 2, next.id)).toBe(stopped)
    const switched = closeSession(opened)
    const other = openReadSession([4], null, null, switched.id)
    expect(other?.queue).toEqual([4])
    expect(advanceSession(opened, 1, switched.id)).toBe(opened)
  })
})

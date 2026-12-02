import { describe, expect, it } from 'vitest'
import { firstClickableToken, focusEscape, readerKeyAction, stepLine } from './deckActions.ts'
import { toggleMark } from './reading.ts'
import { shortcutColumns, shortcutGroups, shortcutKey } from './shortcuts.ts'

describe('reader sentence keys', () => {
  const visible = [0, 2, 4]

  it('steps the visible lines and picks the first clickable word', () => {
    expect(stepLine(visible, null, 1)).toBe(0)
    expect(stepLine(visible, 0, 1)).toBe(2)
    expect(stepLine(visible, 2, -1)).toBe(0)
    expect(stepLine(visible, 4, 1)).toBe(4)
    expect(stepLine(visible, 1, -1)).toBe(4)
    expect(stepLine([], 0, 1)).toBeNull()
    expect(firstClickableToken([{ clickable: false }, { clickable: true }, { clickable: true }])).toBe(1)
    expect(firstClickableToken([{ clickable: false }])).toBeNull()
  })

  it('maps speak, bookmark, translate, and line keys without touching the old ones', () => {
    expect(readerKeyAction('ArrowUp', false)).toBe('line-prev')
    expect(readerKeyAction('ArrowDown', false)).toBe('line-next')
    expect(readerKeyAction('r', false)).toBe('speak-word')
    expect(readerKeyAction('R', false, true)).toBe('speak-line')
    expect(readerKeyAction('b', false)).toBe('bookmark')
    expect(readerKeyAction('T', false)).toBe('translate')
    expect(readerKeyAction('ArrowRight', false)).toBe('next')
    expect(readerKeyAction('K', false)).toBe('known')
    expect(readerKeyAction('Enter', true)).toBe('none')
    expect(readerKeyAction('Escape', false)).toBe('clear')
    expect(readerKeyAction('f', false)).toBe('focus')
    expect(readerKeyAction('F', true)).toBe('focus')
    expect(focusEscape(true, true)).toBe('clear')
    expect(focusEscape(false, true)).toBe('exit')
    expect(focusEscape(false, false)).toBe('none')
  })

  it('toggles the bookmark for the current line', () => {
    const marked = toggleMark({}, 'art-room', 3)
    expect(marked['art-room']).toEqual({ lines: [3], latest: 3 })
    expect(toggleMark(marked, 'art-room', 3)).toEqual({})
    expect(toggleMark(marked, 'art-room', 1)['art-room']).toEqual({ lines: [3, 1], latest: 1 })
  })
})

describe('shortcut sheet', () => {
  it('opens from ? and stays quiet inside a field', () => {
    expect(shortcutKey('?', null, false)).toBe('toggle')
    expect(shortcutKey('？', 'DIV', true)).toBe('toggle')
    expect(shortcutKey('Escape', null, true)).toBe('close')
    expect(shortcutKey('Escape', null, false)).toBe('none')
    expect(shortcutKey('?', 'INPUT', false)).toBe('none')
    expect(shortcutKey('?', 'textarea', true)).toBe('none')
    expect(shortcutKey('Escape', 'SELECT', true)).toBe('none')
    expect(shortcutKey('r', null, false)).toBe('none')
    const titles = shortcutGroups().map((group) => group.title)
    expect(titles).toEqual(['阅读', '复习', '全局'])
    expect(shortcutGroups()[0]?.rows.some((row) => row.keys.join(' ') === '↑ ↓')).toBe(true)
    expect(shortcutGroups()[0]?.rows.some((row) => row.keys.join(' ') === 'F')).toBe(true)
    const review = shortcutGroups().find((group) => group.title === '复习')
    expect(review?.rows.map((row) => row.keys[0])).toEqual(['Space', '1', 'R', 'A', 'Z', 'S', 'E', '['])
    const columns = shortcutColumns()
    expect(columns.reading.map((group) => group.title)).toEqual(['阅读'])
    expect(columns.rest.map((group) => group.title)).toEqual(['复习', '全局'])
  })
})

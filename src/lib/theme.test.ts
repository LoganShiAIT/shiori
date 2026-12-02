import { describe, expect, it } from 'vitest'
import { memoryStore } from './aiExplain.ts'
import { applyTheme, loadTheme, saveTheme, themeLabel } from './theme.ts'

describe('night paper', () => {
  it('remembers the sheet and only marks the root at night', () => {
    const store = memoryStore()
    const root: { dataset: { theme?: string } } = { dataset: {} }
    expect(loadTheme(store)).toBe('day')
    expect(loadTheme(null)).toBe('day')
    applyTheme('day', root)
    expect(root.dataset.theme).toBeUndefined()
    expect(themeLabel('day')).toBe('夜纸')
    const saved = saveTheme(store, 'night')
    expect(saved).toBe('night')
    expect(loadTheme(store)).toBe('night')
    applyTheme(saved, root)
    expect(root.dataset.theme).toBe('night')
    expect(themeLabel('night')).toBe('昼纸')
    applyTheme('day', root)
    expect(root.dataset.theme).toBeUndefined()
    store.setItem('shiori.theme', 'blue')
    expect(loadTheme(store)).toBe('day')
    expect(() => applyTheme('night', null)).not.toThrow()
  })
})

import { describe, expect, it } from 'vitest'
import { SKIP_LABEL, scrollBehavior, showResumeFlash } from './motion.ts'

describe('scrollBehavior', () => {
  it('jumps instantly when the reader prefers reduced motion', () => {
    expect(scrollBehavior(true)).toBe('auto')
    expect(scrollBehavior(false)).toBe('smooth')
    expect(showResumeFlash(true)).toBe(false)
    expect(showResumeFlash(false)).toBe(true)
    expect(SKIP_LABEL).toBe('跳到正文')
  })
})
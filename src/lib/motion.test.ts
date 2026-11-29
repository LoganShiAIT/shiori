import { describe, expect, it } from 'vitest'
import { scrollBehavior } from './motion.ts'

describe('scrollBehavior', () => {
  it('jumps instantly when the reader prefers reduced motion', () => {
    expect(scrollBehavior(true)).toBe('auto')
    expect(scrollBehavior(false)).toBe('smooth')
  })
})
import { describe, expect, it } from 'vitest'
import { avoidSlicedLine, headerClearance, selectionScrollY } from './scroll.ts'

describe('sticky header clearance', () => {
  it('keeps a gap under the measured header', () => {
    expect(headerClearance(108)).toBe(124)
    expect(headerClearance(0)).toBe(16)
    expect(headerClearance(-4)).toBe(16)
  })

  it('scrolls the selected line clear of the header and includes the gloss when it fits', () => {
    const next = selectionScrollY({
      scrollY: 1700,
      viewportHeight: 1100,
      headerHeight: 108,
      lineTop: 1500,
      lineBottom: 1560,
      glossTop: 1680,
      glossHeadBottom: 1760,
    })
    const chrome = headerClearance(108)
    expect(next + chrome).toBeLessThanOrEqual(1500)
    expect(next + 1100).toBeGreaterThanOrEqual(1560)
    expect(next + chrome).toBeLessThanOrEqual(1680)
    expect(next + 1100).toBeGreaterThanOrEqual(1760)
  })

  it('does not pull the selected line under the header when the gloss is far below', () => {
    const next = selectionScrollY({
      scrollY: 0,
      viewportHeight: 800,
      headerHeight: 100,
      lineTop: 200,
      lineBottom: 260,
      glossTop: 4000,
      glossHeadBottom: 4080,
    })
    const chrome = headerClearance(100)
    expect(200).toBeGreaterThanOrEqual(next + chrome)
    expect(260).toBeLessThanOrEqual(next + 800)
    expect(next).toBe(0)
  })

  it('does not stop with the header edge inside a manuscript line', () => {
    const header = 113.578125
    const scrollY = 808
    const lines = [{ top: scrollY + 81.28125, bottom: scrollY + 155.265625 }]
    const next = selectionScrollY({
      scrollY,
      viewportHeight: 1100,
      headerHeight: header,
      lineTop: scrollY + 839.171875,
      lineBottom: scrollY + 913.15625,
      glossTop: scrollY + 1000,
      glossHeadBottom: scrollY + 1120,
      lines,
    })
    const edge = next + headerClearance(header)
    expect(lines.some((line) => line.top < edge - 0.5 && line.bottom > edge + 0.5)).toBe(false)
  })

  it('moves the header edge off a line it would cut through', () => {
    const header = 100
    const lines = [
      { top: 400, bottom: 460 },
      { top: 470, bottom: 530 },
    ]
    const edge = 420
    const scroll = edge - header
    const next = avoidSlicedLine(scroll, header, lines)
    const landed = next + header
    expect(lines.some((line) => line.top < landed - 0.5 && line.bottom > landed + 0.5)).toBe(false)
  })
})

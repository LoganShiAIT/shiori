/** Extra air between the sticky wordmark and the first visible line. */
export const HEADER_SCROLL_GAP = 16

export function headerClearance(headerHeight: number, gap = HEADER_SCROLL_GAP): number {
  if (!Number.isFinite(headerHeight) || headerHeight < 0) return gap
  return headerHeight + gap
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value))
}

function slicedAt(scrollY: number, headerHeight: number, lines: { top: number; bottom: number }[]): { top: number; bottom: number } | undefined {
  const edge = scrollY + headerHeight
  return lines.find((line) => line.top < edge - 0.5 && line.bottom > edge + 0.5)
}

/** Move the scroll so the header edge falls between lines, not through one. */
export function avoidSlicedLine(
  scrollY: number,
  headerHeight: number,
  lines: { top: number; bottom: number }[],
  viewportHeight?: number,
  selected?: { top: number; bottom: number },
): number {
  const chrome = headerClearance(headerHeight)
  let scroll = Math.max(0, scrollY)
  for (let pass = 0; pass < lines.length + 1; pass += 1) {
    const hit = slicedAt(scroll, headerHeight, lines)
    if (!hit) return scroll
    const options = [Math.max(0, hit.bottom - headerHeight), Math.max(0, hit.top - chrome)]
      .filter((next) => {
        if (viewportHeight === undefined || !selected) return true
        const top = next + chrome
        const bottom = next + viewportHeight
        return selected.top >= top - 1 && selected.bottom <= bottom + 1
      })
      .sort((a, b) => Math.abs(a - scroll) - Math.abs(b - scroll))
    const next = options[0]
    if (next === undefined || Math.abs(next - scroll) < 0.5) return scroll
    scroll = next
  }
  return scroll
}

/**
 * Scroll target, in document pixels, after a word is selected.
 * The selected line stays fully below the sticky header.
 * The gloss headword is included when that does not push the line back under the bar.
 * Other lines are not left cut in half by the header.
 */
export function selectionScrollY(input: {
  scrollY: number
  viewportHeight: number
  headerHeight: number
  lineTop: number
  lineBottom: number
  glossTop: number
  glossHeadBottom: number
  lines?: { top: number; bottom: number }[]
}): number {
  const chrome = headerClearance(input.headerHeight)
  const view = input.viewportHeight
  const lineMin = input.lineBottom - view
  const lineMax = input.lineTop - chrome
  const alignLine = () => Math.max(0, lineMin <= lineMax ? clamp(input.scrollY, lineMin, lineMax) : lineMax)

  const glossBelow = input.glossTop >= input.lineBottom - 8
  let next = alignLine()
  if (glossBelow) {
    const glossMin = input.glossHeadBottom + HEADER_SCROLL_GAP - view
    const glossMax = input.glossTop - chrome
    const lo = Math.max(lineMin, glossMin)
    const hi = Math.min(lineMax, glossMax)
    if (lo <= hi) next = Math.max(0, clamp(input.scrollY, lo, hi))
  }
  if (!input.lines?.length) return next
  return avoidSlicedLine(next, input.headerHeight, input.lines, view, {
    top: input.lineTop,
    bottom: input.lineBottom,
  })
}

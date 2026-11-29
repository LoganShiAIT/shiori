import type { ScriptLine } from './parseScript.ts'
import { parseScript } from './parseScript.ts'

const JAPANESE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/

export const PASTE_TITLE = '粘贴文本'
export const PASTE_NOTE = '已读入'

export type StoredScript = {
  id: string
  title: string
  titleZh: string
  blurb: string
  lines: ScriptLine[]
  sourceText: string
  createdAt: string
}

export type PasteResult = { ok: true; script: StoredScript; note: typeof PASTE_NOTE } | { ok: false; message: string }

export function scriptTitleFull(lines: { text: string }[]): string {
  const text = lines[0]?.text.replace(/^（/, '').replace(/）$/, '').trim()
  return text || PASTE_TITLE
}

export function scriptHeading(lines: { text: string }[]): string {
  const text = scriptTitleFull(lines)
  if (text === PASTE_TITLE) return text
  const chars = [...text]
  if (chars.length <= 16) return text
  return `${chars.slice(0, 16).join('')}…`
}

/** Full first line. The tab clips it with an ellipsis; the page heading keeps this string. */
export function pasteTabLabel(script: { lines: { text: string }[] }): string {
  return scriptTitleFull(script.lines)
}

export function manuscriptTitle(
  card: { scriptId?: string; scriptTitle: string },
  scripts: { id: string; title: string; lines: { text: string }[] }[],
): string {
  const found = card.scriptId ? scripts.find((item) => item.id === card.scriptId) : undefined
  if (found) return found.title === PASTE_TITLE ? scriptTitleFull(found.lines) : found.title
  return card.scriptTitle
}

export function sourceLine(title: string, speaker: string): string {
  return [title, speaker].filter(Boolean).join(' · ')
}

export type ReaderPlace = {
  scroll: number
  selected: { line: number; token: number } | null
}

export function withReaderPlace(
  places: ReadonlyMap<string, ReaderPlace>,
  id: string,
  place: ReaderPlace,
): Map<string, ReaderPlace> {
  const next = new Map(places)
  next.set(id, place)
  return next
}

export function restoreReaderPlace(places: ReadonlyMap<string, ReaderPlace>, id: string): ReaderPlace {
  return places.get(id) ?? { scroll: 0, selected: null }
}

export function pasteFailureMessage(): string {
  return '没有读到剪贴板。'
}

export function pasteScriptFrom(text: string, id: string, now: Date): PasteResult {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, message: '剪贴板是空的。' }
  if (!JAPANESE.test(trimmed)) return { ok: false, message: '这段里没有可用的日文。' }
  const lines = parseScript(trimmed)
  if (lines.length === 0) return { ok: false, message: '这段里没有可用的日文。' }
  return {
    ok: true,
    note: PASTE_NOTE,
    script: {
      id,
      title: PASTE_TITLE,
      titleZh: PASTE_TITLE,
      blurb: '留在这台浏览器里，不会上传。',
      lines,
      sourceText: trimmed,
      createdAt: now.toISOString(),
    },
  }
}

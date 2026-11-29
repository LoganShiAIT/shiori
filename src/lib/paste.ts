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

export function scriptHeading(lines: { text: string }[]): string {
  const text = lines[0]?.text.replace(/^（/, '').replace(/）$/, '').trim()
  if (!text) return PASTE_TITLE
  const chars = [...text]
  if (chars.length <= 16) return text
  return `${chars.slice(0, 16).join('')}…`
}

/** Manuscript tab for a stored paste. Always the first line, even when it is the only paste. */
export function pasteTabLabel(script: { lines: { text: string }[] }): string {
  return scriptHeading(script.lines)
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

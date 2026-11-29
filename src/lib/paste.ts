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

/** A learner-given name, or the first line when the paste is still untitled. */
export function scriptDisplayTitle(script: { title: string; lines: { text: string }[] }): string {
  const named = script.title.trim()
  if (named && named !== PASTE_TITLE) return named
  return scriptTitleFull(script.lines)
}

export function scriptHeading(lines: { text: string }[]): string {
  const text = scriptTitleFull(lines)
  if (text === PASTE_TITLE) return text
  const chars = [...text]
  if (chars.length <= 16) return text
  return `${chars.slice(0, 16).join('')}…`
}

/** Full first line. The tab clips it with an ellipsis; the page heading keeps this string. */
export function pasteTabLabel(script: { title: string; lines: { text: string }[] }): string {
  return scriptDisplayTitle(script)
}

export function manuscriptTitle(
  card: { scriptId?: string; scriptTitle: string },
  scripts: { id: string; title: string; lines: { text: string }[] }[],
): string {
  const found = card.scriptId ? scripts.find((item) => item.id === card.scriptId) : undefined
  if (found) return scriptDisplayTitle(found)
  return card.scriptTitle
}

export function sourceLine(title: string, speaker: string): string {
  return [title, speaker].filter(Boolean).join(' · ')
}

export function sourceTabLabel(title: string, max = 10): string {
  const chars = [...title]
  if (chars.length <= max) return title
  return `${chars.slice(0, max - 1).join('')}…`
}

/** Native tooltip for a label that no longer shows the whole name. */
export function truncatedTitle(full: string): string | undefined {
  return sourceTabLabel(full) === full ? undefined : full
}

export function scriptForCard(
  card: { scriptId?: string; scriptTitle: string },
  scripts: { id: string; title: string; lines: { text: string }[] }[],
): { id: string; title: string; lines: { text: string }[] } | undefined {
  if (card.scriptId) {
    const byId = scripts.find((item) => item.id === card.scriptId)
    if (byId) return byId
  }
  const byTitle = scripts.find((item) => item.title === card.scriptTitle)
  if (byTitle) return byTitle
  return scripts.find((item) => scriptDisplayTitle(item) === card.scriptTitle)
}

export function reviewThisScriptHref(title: string): string {
  return `/review?${new URLSearchParams({ source: title }).toString()}`
}

/** 改原文 updates the open paste. The new-paste composer never reuses that id. */
export function editingPasteId(isNewComposer: boolean, editing: boolean, savedId?: string): string | undefined {
  if (isNewComposer || !editing || !savedId) return undefined
  return savedId
}

/** Quiet confirm. The manuscript goes; the cards and their schedule stay under this title. */
export function scriptRemovePrompt(title: string): string {
  const name = title.trim() || PASTE_TITLE
  return `这会移出这一篇。卡片还在，仍可按「${name}」复习。`
}

export function cardSourceTitles(
  card: { scriptId?: string; scriptTitle: string; examples?: { scriptId?: string; scriptTitle?: string }[] },
  scripts: { id: string; title: string; lines?: { text: string }[] }[],
): string[] {
  const titles: string[] = []
  const add = (title: string | undefined) => {
    if (title && !titles.includes(title)) titles.push(title)
  }
  const resolve = (id?: string, fallback?: string) => {
    const found = id ? scripts.find((item) => item.id === id) : undefined
    if (!found) {
      add(fallback)
      return
    }
    add(scriptDisplayTitle({ title: found.title, lines: found.lines ?? [] }))
  }
  resolve(card.scriptId, card.scriptTitle)
  for (const example of card.examples ?? []) resolve(example.scriptId, example.scriptTitle)
  return titles
}

export function orderedSourceTitles(
  cards: { scriptId?: string; scriptTitle: string; examples?: { scriptId?: string; scriptTitle?: string }[] }[],
  samples: { id: string; title: string }[],
  pastes: { id: string; title: string; lines: { text: string }[] }[],
): string[] {
  const scripts = [...samples, ...pastes]
  const used = new Set(cards.flatMap((card) => cardSourceTitles(card, scripts)))
  const ordered: string[] = []
  for (const sample of samples) {
    if (used.has(sample.title)) ordered.push(sample.title)
  }
  for (const paste of pastes) {
    const title = scriptDisplayTitle(paste)
    if (used.has(title) && !ordered.includes(title)) ordered.push(title)
  }
  for (const card of cards) {
    for (const title of cardSourceTitles(card, scripts)) {
      if (!ordered.includes(title)) ordered.push(title)
    }
  }
  return ordered
}

export function cardInSource(
  card: { scriptId?: string; scriptTitle: string; examples?: { scriptId?: string; scriptTitle?: string }[] },
  source: string,
  scripts: { id: string; title: string; lines?: { text: string }[] }[],
): boolean {
  return cardSourceTitles(card, scripts).includes(source)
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

export function pasteScriptFrom(text: string, id: string, now: Date, title = ''): PasteResult {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, message: '剪贴板是空的。' }
  if (!JAPANESE.test(trimmed)) return { ok: false, message: '这段里没有可用的日文。' }
  const lines = parseScript(trimmed)
  if (lines.length === 0) return { ok: false, message: '这段里没有可用的日文。' }
  const named = title.trim()
  const storedTitle = named && named !== PASTE_TITLE ? named : PASTE_TITLE
  return {
    ok: true,
    note: PASTE_NOTE,
    script: {
      id,
      title: storedTitle,
      titleZh: storedTitle,
      blurb: '留在这台浏览器里，不会上传。',
      lines,
      sourceText: trimmed,
      createdAt: now.toISOString(),
    },
  }
}

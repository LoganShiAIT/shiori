const KANA = /[\u3040-\u30ff]/
const HAN = /[\u3400-\u9fff]/
const CN_PUNCT = /[，。？！、；：]/
const SPEAKER_ONLY = /^(?:【[^】]{1,16}】|[^：:\s]{1,16}[：:])$/

export type CueSplit = {
  keep: string[]
  translation: string | null
}

export function isJapaneseLine(text: string): boolean {
  return KANA.test(text)
}

/** A Chinese reference line has no kana. A bare speaker tag is not a translation. */
export function isChineseReference(text: string): boolean {
  const line = text.normalize('NFC').trim()
  if (!line || KANA.test(line) || SPEAKER_ONLY.test(line)) return false
  return HAN.test(line) || CN_PUNCT.test(line)
}

/** Keep every Japanese line. A cue needs both a kana line and a Chinese line before anything is split off. */
export function splitCue(lines: readonly string[]): CueSplit {
  const cleaned = lines.map((line) => line.normalize('NFC').trim()).filter(Boolean)
  if (cleaned.length < 2) return { keep: cleaned, translation: null }
  const japanese = cleaned.filter(isJapaneseLine)
  const chinese = cleaned.filter(isChineseReference)
  if (japanese.length === 0 || chinese.length === 0) return { keep: cleaned, translation: null }
  return {
    keep: cleaned.filter((line) => !isChineseReference(line)),
    translation: chinese.join('\n'),
  }
}

export function glossToggleLabel(shown: boolean): '显译文' | '藏译文' {
  return shown ? '藏译文' : '显译文'
}

const GLOSS_KEY = 'shiori.lineGlosses'

export type StoredGloss = {
  index: number
  text: string
  translation: string
}

type GlossStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function readBook(store: GlossStore | null): Record<string, StoredGloss[]> {
  if (!store) return {}
  try {
    const parsed = JSON.parse(store.getItem(GLOSS_KEY) ?? '') as Record<string, StoredGloss[]>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function loadScriptGlosses(store: GlossStore | null, scriptId: string): StoredGloss[] {
  const list = readBook(store)[scriptId]
  return Array.isArray(list) ? list.filter((item) => item && typeof item.translation === 'string' && item.translation.trim()) : []
}

export function saveScriptGlosses(store: GlossStore | null, scriptId: string, glosses: readonly StoredGloss[]): void {
  if (!store) return
  const book = readBook(store)
  const kept = glosses.filter((item) => item.translation.trim())
  if (kept.length === 0) delete book[scriptId]
  else book[scriptId] = kept.map((item) => ({ index: item.index, text: item.text, translation: item.translation.trim() }))
  store.setItem(GLOSS_KEY, JSON.stringify(book))
}

export function showReference(
  view: { text?: string; error?: string | null; hidden?: boolean; userHid?: boolean } | undefined,
  revealAll: boolean,
): boolean {
  if (!view?.text || view.error) return false
  if (view.userHid) return false
  if (revealAll) return true
  return !view.hidden
}

const PIN_KEY = 'shiori.pins'
const SENTENCE_KEY = 'shiori.lastSentence'

type PrefStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function pinLabel(pinned: boolean): '置顶' | '已置顶' {
  return pinned ? '已置顶' : '置顶'
}

export function normalizePins(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const pins: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const id = item.trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    pins.push(id)
  }
  return pins
}

export function loadPins(store: PrefStore | null): string[] {
  if (!store) return []
  try {
    return normalizePins(JSON.parse(store.getItem(PIN_KEY) ?? 'null'))
  } catch {
    return []
  }
}

export function savePins(store: PrefStore | null, pins: readonly string[]): string[] {
  const next = normalizePins(pins)
  store?.setItem(PIN_KEY, JSON.stringify(next))
  return next
}

export function togglePin(pins: readonly string[], id: string): string[] {
  const key = id.trim()
  if (!key) return normalizePins(pins)
  const current = normalizePins(pins)
  if (current.includes(key)) return current.filter((item) => item !== key)
  return [...current, key]
}

/** Pinned manuscripts stay in pin order. Everything else keeps its original order. */
export function orderManuscripts<T extends { id: string }>(items: readonly T[], pins: readonly string[]): T[] {
  const byId = new Map(items.map((item) => [item.id, item]))
  const pinned = normalizePins(pins).flatMap((id) => {
    const item = byId.get(id)
    return item ? [item] : []
  })
  const pinnedIds = new Set(pinned.map((item) => item.id))
  return [...pinned, ...items.filter((item) => !pinnedIds.has(item.id))]
}

export function normalizeLastSentences(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {}
  const sentences: Record<string, number> = {}
  for (const [key, line] of Object.entries(value as Record<string, unknown>)) {
    const id = key.trim()
    if (!id || typeof line !== 'number' || !Number.isInteger(line) || line < 0) continue
    sentences[id] = line
  }
  return sentences
}

export function loadLastSentences(store: PrefStore | null): Record<string, number> {
  if (!store) return {}
  try {
    return normalizeLastSentences(JSON.parse(store.getItem(SENTENCE_KEY) ?? 'null'))
  } catch {
    return {}
  }
}

export function saveLastSentences(store: PrefStore | null, sentences: Record<string, number>): Record<string, number> {
  const next = normalizeLastSentences(sentences)
  store?.setItem(SENTENCE_KEY, JSON.stringify(next))
  return next
}

export function rememberSentence(sentences: Record<string, number>, id: string, line: number): Record<string, number> {
  const key = id.trim()
  if (!key || !Number.isInteger(line) || line < 0) return normalizeLastSentences(sentences)
  return { ...normalizeLastSentences(sentences), [key]: line }
}

/** X is the stay among the sentences still on the page. No stay yet starts at the first. */
export function progressLabel(lastLine: number | undefined, visible: readonly number[]): string | null {
  const total = visible.length
  if (total === 0) return null
  const at = lastLine == null ? -1 : visible.indexOf(lastLine)
  const place = at >= 0 ? at + 1 : 1
  return `已至 ${place} / ${total} 句`
}

/** The first sentence is where a manuscript already opens, so it needs no resume link. */
export function showLastSentence(line: number | undefined, length: number): boolean {
  return line != null && line > 0 && line < length
}

export function mergePins(local: readonly string[], incoming: readonly string[]): string[] {
  return normalizePins([...incoming, ...local])
}

export function mergeLastSentences(
  local: Record<string, number> | undefined,
  incoming: Record<string, number> | undefined,
): Record<string, number> {
  return { ...normalizeLastSentences(local), ...normalizeLastSentences(incoming) }
}

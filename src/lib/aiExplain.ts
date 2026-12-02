export type AiSettings = {
  baseUrl: string
  model: string
  apiKey: string
}

export type AiEnv = {
  apiKey?: string
  baseUrl?: string
  model?: string
}

export type AiSections = {
  gloss: string
  sense: string
  grammar: string
}

export type ParsedExplanation =
  | { kind: 'sections'; sections: AiSections }
  | { kind: 'plain'; text: string }

export type CachedExplanation = {
  parsed: ParsedExplanation
  at: string
}

export type DialogueLine = {
  speaker: string
  text: string
}

export type ChatMessage = {
  role: 'system' | 'user'
  content: string
}

export type KeyValueStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const CONFIG_KEY = 'shiori.ai'
const CACHE_KEY = 'shiori.ai.cache'
const CACHE_LIMIT = 80
const DEFAULT_MODEL = 'gpt-4o-mini'

export function memoryStore(): KeyValueStore {
  const items = new Map<string, string>()
  return {
    getItem(key) {
      return items.get(key) ?? null
    },
    setItem(key, value) {
      items.set(key, value)
    },
    removeItem(key) {
      items.delete(key)
    },
  }
}

export function browserStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

export function isLocalAiHost(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl.trim()).hostname.replace(/^\[|\]$/g, '')
    return host === 'localhost' || host === '127.0.0.1' || host === '::1'
  } catch {
    return false
  }
}

function cleanSettings(input: AiSettings): AiSettings {
  return {
    baseUrl: input.baseUrl.trim().replace(/\/$/, ''),
    model: input.model.trim() || DEFAULT_MODEL,
    apiKey: input.apiKey.trim(),
  }
}

/** A saved override wins. With nothing saved, the Vite env vars are the default. */
export function resolveAiSettings(saved: AiSettings | null, env: AiEnv = {}): AiSettings | null {
  const source = saved
    ? cleanSettings(saved)
    : cleanSettings({
        baseUrl: env.baseUrl ?? '',
        model: env.model ?? '',
        apiKey: env.apiKey ?? '',
      })
  if (!source.baseUrl) return null
  if (!source.apiKey && !isLocalAiHost(source.baseUrl)) return null
  return source
}

export function loadAiSettings(store: KeyValueStore | null): AiSettings | null {
  if (!store) return null
  const raw = store.getItem(CONFIG_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<AiSettings>
    if (!parsed || typeof parsed !== 'object') return null
    return {
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
      model: typeof parsed.model === 'string' ? parsed.model : '',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
    }
  } catch {
    return null
  }
}

export function saveAiSettings(store: KeyValueStore | null, settings: AiSettings | null): void {
  if (!store) return
  if (!settings) {
    store.removeItem(CONFIG_KEY)
    return
  }
  store.setItem(CONFIG_KEY, JSON.stringify(settings))
}

function lineText(line: { speaker?: string; text: string }): DialogueLine {
  return { speaker: line.speaker?.trim() ?? '', text: line.text }
}

/** Up to two lines before the click, and one line after. */
export function dialogueContext(
  lines: { speaker?: string; text: string }[],
  index: number,
): { before: DialogueLine[]; current: DialogueLine; after: DialogueLine[] } {
  const current = lines[index] ? lineText(lines[index]) : { speaker: '', text: '' }
  const before = lines.slice(Math.max(0, index - 2), index).map((line) => lineText(line))
  const after = lines.slice(index + 1, index + 2).map((line) => lineText(line))
  return { before, current, after }
}

function formatLine(line: DialogueLine): string {
  return line.speaker ? `${line.speaker}：${line.text}` : line.text
}

export function buildExplainMessages(input: {
  surface: string
  lemma: string
  reading: string
  pos: string
  before: DialogueLine[]
  current: DialogueLine
  after: DialogueLine[]
}): ChatMessage[] {
  const before = input.before.map(formatLine).join('\n') || '（没有更早的台词）'
  const after = input.after.map(formatLine).join('\n') || '（没有后一句）'
  return [
    {
      role: 'system',
      content:
        '你是日语老师。根据视觉小说台词的上下文，用中文讲解被点中的词。只返回 JSON，不要代码块，不要自称模型。字段：gloss（语境释义，贴着这一幕和说话人，一两句）、sense（句意与语气，含自然中文和语气）、grammar（这句里的活用或句式，一句）。',
    },
    {
      role: 'user',
      content: [
        `词：${input.surface}`,
        `词典形：${input.lemma}`,
        `读音：${input.reading || '未知'}`,
        `词性：${input.pos}`,
        '前文：',
        before,
        '当前：',
        formatLine(input.current),
        '后文：',
        after,
      ].join('\n'),
    },
  ]
}

function sectionText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function parseAiExplanation(raw: string): ParsedExplanation {
  const trimmed = raw.trim()
  if (!trimmed) return { kind: 'plain', text: '' }
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  const body = fenced?.[1]?.trim() || trimmed
  if (body.startsWith('{')) {
    try {
      const parsed = JSON.parse(body) as Record<string, unknown>
      const sections = {
        gloss: sectionText(parsed.gloss),
        sense: sectionText(parsed.sense),
        grammar: sectionText(parsed.grammar),
      }
      if (sections.gloss || sections.sense || sections.grammar) return { kind: 'sections', sections }
    } catch {
      // Plain text that only looked like JSON.
    }
  }
  return { kind: 'plain', text: trimmed }
}

export function explanationCacheKey(scriptId: string, lineIndex: number, surface: string, model: string): string {
  return `${scriptId}\u0000${lineIndex}\u0000${surface}\u0000${model}`
}

export function readExplainCache(cache: ReadonlyMap<string, CachedExplanation>, key: string): CachedExplanation | null {
  return cache.get(key) ?? null
}

export function writeExplainCache(
  cache: Map<string, CachedExplanation>,
  key: string,
  parsed: ParsedExplanation,
  at: string,
): void {
  cache.delete(key)
  cache.set(key, { parsed, at })
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

export function dropExplainCache(cache: Map<string, CachedExplanation>, key: string): void {
  cache.delete(key)
}

export function loadExplainCache(store: KeyValueStore | null): Map<string, CachedExplanation> {
  const cache = new Map<string, CachedExplanation>()
  if (!store) return cache
  const raw = store.getItem(CACHE_KEY)
  if (!raw) return cache
  try {
    const parsed = JSON.parse(raw) as { key: string; value: CachedExplanation }[]
    if (!Array.isArray(parsed)) return cache
    for (const item of parsed) {
      if (!item || typeof item.key !== 'string' || !item.value?.parsed) continue
      cache.set(item.key, item.value)
    }
  } catch {
    return cache
  }
  return cache
}

export function saveExplainCache(store: KeyValueStore | null, cache: ReadonlyMap<string, CachedExplanation>): void {
  if (!store) return
  const entries = [...cache.entries()].map(([key, value]) => ({ key, value }))
  store.setItem(CACHE_KEY, JSON.stringify(entries))
}

export function formatHttpFailure(status: number, body: string): string {
  let detail = ''
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } | string; message?: string }
    if (typeof parsed.error === 'string') detail = parsed.error
    else if (parsed.error && typeof parsed.error === 'object' && typeof parsed.error.message === 'string') {
      detail = parsed.error.message
    } else if (typeof parsed.message === 'string') detail = parsed.message
  } catch {
    detail = body.trim()
  }
  const extra = detail.replace(/\s+/g, ' ').slice(0, 80)
  return extra ? `连接失败（${status}）${extra}` : `连接失败（${status}）`
}

export function networkFailure(error: unknown): string {
  if (error instanceof Error && error.name === 'AbortError') return '连接失败。超时了。'
  const message = error instanceof Error ? error.message.trim() : ''
  return message ? `连接失败。${message}` : '连接失败。'
}

export function aiFailureNote(reason: string): string {
  const trimmed = reason.trim()
  if (!trimmed) return '语境讲解没有写成。仍用本地讲解。'
  return `语境讲解没有写成。${trimmed}`
}

/** Keep a hand-edited 释义. Otherwise let the scene gloss replace the local one. */
export function prefillMeaning(localMeaning: string, aiGloss: string | null, current: string | null): string {
  if (!aiGloss) return current ?? localMeaning
  if (current === null || current === localMeaning) return aiGloss
  return current
}

type FetchLike = (input: string, init: RequestInit) => Promise<Response>

export async function completeChat(
  settings: AiSettings,
  messages: ChatMessage[],
  options: { fetchImpl?: FetchLike; timeoutMs?: number; maxTokens?: number; signal?: AbortSignal } = {},
): Promise<{ ok: true; content: string } | { ok: false; message: string }> {
  const fetchImpl = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? 12000
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const onAbort = () => controller.abort()
  options.signal?.addEventListener('abort', onAbort)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`
  try {
    const response = await fetchImpl(`${settings.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: settings.model || DEFAULT_MODEL,
        temperature: 0.2,
        max_tokens: options.maxTokens,
        messages,
      }),
      signal: controller.signal,
    })
    const body = await response.text()
    if (!response.ok) return { ok: false, message: formatHttpFailure(response.status, body) }
    let content = ''
    try {
      const data = JSON.parse(body) as { choices?: { message?: { content?: string } }[] }
      content = data.choices?.[0]?.message?.content?.trim() ?? ''
    } catch {
      return { ok: false, message: '连接失败。返回的不是 JSON。' }
    }
    return { ok: true, content }
  } catch (error) {
    return { ok: false, message: networkFailure(error) }
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', onAbort)
  }
}

export async function testAiConnection(
  settings: AiSettings,
  fetchImpl?: FetchLike,
): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const result = await completeChat(
    settings,
    [
      { role: 'user', content: 'ping' },
    ],
    { fetchImpl, timeoutMs: 8000, maxTokens: 1 },
  )
  if (!result.ok) return result
  return { ok: true, message: '已连通' }
}

import {
  completeChat,
  dialogueContext,
  dropExplainCache,
  readExplainCache,
  writeExplainCache,
  type AiSettings,
  type CachedExplanation,
  type ChatMessage,
  type DialogueLine,
} from './aiExplain.ts'

export const TRANSLATE_UNCONFIGURED = '先在「AI 接口」里配好模型。'
export const TRANSLATE_OPEN = '打开 AI 接口'
export const TRANSLATE_RETRY = '重译'
export const TRANSLATE_HIDE = '藏起'
export const TRANSLATE_PENDING = '正在翻译…'

export function translateButtonLabel(state: 'idle' | 'shown' | 'hidden'): '译这句' | '藏译文' | '译文' {
  if (state === 'shown') return '藏译文'
  if (state === 'hidden') return '译文'
  return '译这句'
}

export function translationCacheKey(scriptId: string, lineIndex: number, text: string, model: string): string {
  return `tr\u0000${scriptId}\u0000${lineIndex}\u0000${text}\u0000${model}`
}

export function translationFailure(reason: string): string {
  const trimmed = reason.trim()
  if (!trimmed) return '没有译出来。'
  return `没有译出来。${trimmed}`
}

/** One spoken Chinese sentence. Headings, fences, and a leading label are dropped. */
export function parseTranslation(raw: string): string {
  let text = raw.trim()
  const fenced = text.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/i)
  if (fenced?.[1]) text = fenced[1].trim()
  const line = text
    .split(/\n+/)
    .map((item) => item.replace(/^#{1,6}\s*/, '').replace(/^译文[:：]\s*/, '').trim())
    .find((item) => item.length > 0 && item !== '译文')
  text = line ?? ''
  if (
    (text.startsWith('「') && text.endsWith('」')) ||
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith('“') && text.endsWith('”'))
  ) {
    text = text.slice(1, -1).trim()
  }
  return text.replace(/\s+/g, ' ').trim()
}

function formatLine(line: DialogueLine): string {
  return line.speaker ? `${line.speaker}：${line.text}` : line.text
}

export function buildTranslateMessages(input: {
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
        '你是视觉小说译者。只输出一句自然的简体中文，贴合当前说话人的口吻。不要标题，不要解释，不要 Markdown，不要用引号把整句包起来。',
    },
    {
      role: 'user',
      content: ['前文：', before, '当前：', formatLine(input.current), '后文：', after, '请只翻译「当前」这一句。'].join('\n'),
    },
  ]
}

export function sentenceContext(lines: { speaker?: string; text: string }[], index: number) {
  return dialogueContext(lines, index)
}

/** A hand edit stays. Otherwise the translation replaces the local sentence gloss. */
export function sentenceCardMeaning(fallback: string, translation: string | null, edited: string | null): string {
  const gloss = translation?.trim() ?? ''
  const hand = edited?.trim() ?? ''
  if (!gloss) return hand || fallback
  if (!hand || hand === fallback.trim()) return gloss
  return hand
}

type FetchLike = (input: string, init: RequestInit) => Promise<Response>

/** Cached hits skip the network. A failure never invents a translation. */
export async function translateSentence(input: {
  settings: AiSettings | null
  scriptId: string
  lineIndex: number
  text: string
  before: DialogueLine[]
  current: DialogueLine
  after: DialogueLine[]
  cache: Map<string, CachedExplanation>
  force?: boolean
  fetchImpl?: FetchLike
  timeoutMs?: number
  at?: string
}): Promise<{ ok: true; text: string; cached: boolean } | { ok: false; message: string; unconfigured?: boolean }> {
  if (!input.settings) return { ok: false, message: TRANSLATE_UNCONFIGURED, unconfigured: true }
  const key = translationCacheKey(input.scriptId, input.lineIndex, input.text, input.settings.model)
  if (input.force) dropExplainCache(input.cache, key)
  const cached = readExplainCache(input.cache, key)
  if (cached?.parsed.kind === 'plain' && cached.parsed.text) {
    return { ok: true, text: cached.parsed.text, cached: true }
  }
  const result = await completeChat(input.settings, buildTranslateMessages(input), {
    fetchImpl: input.fetchImpl,
    timeoutMs: input.timeoutMs ?? 12000,
  })
  if (!result.ok) return { ok: false, message: translationFailure(result.message) }
  const text = parseTranslation(result.content)
  if (!text) return { ok: false, message: translationFailure('没有读到译文。') }
  writeExplainCache(input.cache, key, { kind: 'plain', text }, input.at ?? new Date().toISOString())
  return { ok: true, text, cached: false }
}

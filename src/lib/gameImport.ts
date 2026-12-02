import type { StoredScript } from './paste.ts'
import { containsJapanese, parseScript, prepareScriptText, stripLeadingStamp, type ScriptLine } from './parseScript.ts'

export const LIVE_TITLE = '实时台词'
export const DEFAULT_SOCKET_URL = 'ws://127.0.0.1:6677'

export type LiveFeed = {
  lastSnapshot: string | null
  lastKey: string | null
}

export const EMPTY_LIVE_FEED: LiveFeed = { lastSnapshot: null, lastKey: null }

export type LiveIgnore = 'empty' | 'repeat' | 'no-japanese'

export type LiveIngest = {
  feed: LiveFeed
  lines: ScriptLine[]
  ignored: LiveIgnore | null
}

export type HookMessage = {
  text: string
  speaker?: string
}

const MIN_HOOK_UNITS = 6

function units(text: string): string[] {
  return [...text]
}

function distinctCount(text: string): number {
  return new Set(units(text)).size
}

/**
 * Whole-line copies from a broken hook: こんにちはこんにちは → こんにちは.
 * The repeated piece must be at least three characters and contain two different ones,
 * so まあまあ / うんうん / いい stay intact.
 */
function collapseRepeatedChunk(text: string): string {
  const chars = units(text)
  const count = chars.length
  if (count < MIN_HOOK_UNITS) return text
  for (let size = 3; size <= Math.floor(count / 2); size += 1) {
    if (count % size !== 0) continue
    const times = count / size
    if (times < 2) continue
    const chunk = chars.slice(0, size).join('')
    let same = true
    for (let time = 1; time < times; time += 1) {
      if (chars.slice(time * size, (time + 1) * size).join('') !== chunk) {
        same = false
        break
      }
    }
    if (!same || distinctCount(chunk) < 2) continue
    return chunk
  }
  return text
}

/**
 * Each character drawn twice: ああいいうう → あいう.
 * Runs only when every character is paired, the line is long enough, and the
 * collapsed line still has two different characters. いい / おおきい / ゆっくり / ありがとう do not match.
 */
function collapseDoubledCharacters(text: string): string {
  const chars = units(text)
  if (chars.length < MIN_HOOK_UNITS || chars.length % 2 !== 0) return text
  for (let index = 0; index < chars.length; index += 2) {
    if (chars[index] !== chars[index + 1]) return text
  }
  const collapsed = chars.filter((_, index) => index % 2 === 0).join('')
  if (units(collapsed).length < 3 || distinctCount(collapsed) < 2) return text
  return collapsed
}

/** Optional Textractor cleanup. Off unless the reader turns it on. */
export function sanitizeHookRepeats(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return trimmed
  const chunked = collapseRepeatedChunk(trimmed)
  const doubled = collapseDoubledCharacters(chunked)
  return collapseRepeatedChunk(doubled)
}

export function scriptLineSource(line: ScriptLine): string {
  if (line.type === 'speech') return `${line.speaker}：${line.text}`
  return line.text
}

export function liveLineKey(line: ScriptLine): string {
  if (line.type === 'speech') return `s\u0000${line.speaker}\u0000${line.text}`
  return `${line.type}\u0000${line.text}`
}

function lineHasJapanese(line: ScriptLine): boolean {
  return containsJapanese(line.text) || (line.type === 'speech' && containsJapanese(line.speaker))
}

function normalizeLiveLine(rawLine: string, sanitize: boolean): ScriptLine | null {
  let trimmed = stripLeadingStamp(rawLine.trim())
  if (!trimmed) return null
  if (sanitize) {
    const whole = sanitizeHookRepeats(trimmed)
    if (whole) trimmed = whole
  }
  const parsed = parseScript(trimmed)
  if (parsed.length !== 1) return null
  const line = parsed[0]
  if (!line) return null
  let next = line
  if (sanitize) {
    const text = sanitizeHookRepeats(line.text)
    if (!text) return null
    if (text !== line.text) next = { ...line, text }
  }
  if (!lineHasJapanese(next)) return null
  return next
}

function normalizeSnapshot(raw: string): string {
  return raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
}

/** Clipboard and WebSocket share this. Consecutive copies and blank polls add nothing. */
export function ingestLiveText(feed: LiveFeed, raw: string, sanitize: boolean): LiveIngest {
  const snapshot = normalizeSnapshot(raw)
  if (!snapshot) return { feed, lines: [], ignored: 'empty' }
  if (snapshot === feed.lastSnapshot) return { feed, lines: [], ignored: 'repeat' }

  let chunk = snapshot
  if (feed.lastSnapshot && snapshot.startsWith(`${feed.lastSnapshot}\n`)) {
    chunk = snapshot.slice(feed.lastSnapshot.length).replace(/^\n+/, '')
    if (!chunk) return { feed: { ...feed, lastSnapshot: snapshot }, lines: [], ignored: 'repeat' }
  }

  const lines: ScriptLine[] = []
  let lastKey = feed.lastKey
  for (const piece of chunk.split('\n')) {
    const line = normalizeLiveLine(piece, sanitize)
    if (!line) continue
    const key = liveLineKey(line)
    if (key === lastKey) continue
    lines.push(line)
    lastKey = key
  }

  const nextFeed = { lastSnapshot: snapshot, lastKey }
  if (lines.length > 0) return { feed: nextFeed, lines, ignored: null }
  if (!containsJapanese(chunk)) return { feed: nextFeed, lines: [], ignored: 'no-japanese' }
  return { feed: nextFeed, lines: [], ignored: 'repeat' }
}

export function manualLiveMessage(ignored: LiveIgnore | null): string | null {
  if (ignored === 'empty') return '这一行是空的。'
  if (ignored === 'no-japanese') return '这一行里没有日文。'
  if (ignored === 'repeat') return '这一行已经在了。'
  return null
}

export function appendLiveScript(
  current: StoredScript | null,
  lines: ScriptLine[],
  id: string,
  now: Date,
  title = LIVE_TITLE,
): StoredScript | null {
  if (lines.length === 0) return current
  const chunk = lines.map(scriptLineSource).join('\n')
  if (!current) {
    const named = title.trim() || LIVE_TITLE
    return {
      id,
      title: named,
      titleZh: named,
      blurb: '从游戏听来的台词，留在这台浏览器里。',
      lines,
      sourceText: chunk,
      createdAt: now.toISOString(),
    }
  }
  return {
    ...current,
    lines: [...current.lines, ...lines],
    sourceText: current.sourceText ? `${current.sourceText}\n${chunk}` : chunk,
  }
}

function messageFromRecord(record: Record<string, unknown>): HookMessage | null {
  const textValue = record.text ?? record.sentence ?? record.original ?? record.line
  if (typeof textValue !== 'string' || !textValue.trim()) return null
  const speakerValue = record.speaker ?? record.name
  const speaker = typeof speakerValue === 'string' && speakerValue.trim() ? speakerValue.trim() : undefined
  return { text: textValue.trim(), speaker }
}

function messagesFromJson(json: unknown): HookMessage[] {
  if (typeof json === 'string') return json.trim() ? [{ text: json.trim() }] : []
  if (Array.isArray(json)) return json.flatMap((item) => messagesFromJson(item))
  if (!json || typeof json !== 'object') return []
  const message = messageFromRecord(json as Record<string, unknown>)
  return message ? [message] : []
}

/** Plain text, or JSON `{ text, speaker }` / `{ sentence }` / a list of those. */
export function parseHookPayload(data: string): HookMessage[] {
  const trimmed = data.trim()
  if (!trimmed) return []
  if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('"')) {
    try {
      return messagesFromJson(JSON.parse(trimmed) as unknown)
    } catch {
      return [{ text: trimmed }]
    }
  }
  return [{ text: trimmed }]
}

function messageToLine(message: HookMessage): string {
  const text = message.text.trim()
  if (!message.speaker) return text
  const parsed = parseScript(text)
  if (parsed.length === 1 && parsed[0]?.type === 'speech') return text
  return `${message.speaker}：${text}`
}

export function hookPayloadToRaw(data: string): string | null {
  const lines = parseHookPayload(data).map(messageToLine).filter((line) => line.length > 0)
  if (lines.length === 0) return null
  return lines.join('\n')
}

export async function socketDataText(data: unknown): Promise<string | null> {
  if (typeof data === 'string') return data
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data)
  if (ArrayBuffer.isView(data)) return new TextDecoder().decode(data)
  if (typeof Blob !== 'undefined' && data instanceof Blob) return data.text()
  return null
}

export function isSocketUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim())
    return parsed.protocol === 'ws:' || parsed.protocol === 'wss:'
  } catch {
    return false
  }
}

export function clipboardWatchFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  if (message.includes('没有把剪贴板')) return '这台浏览器读不到剪贴板。可以在下面贴一行。'
  const name = typeof error === 'object' && error && 'name' in error ? String((error as { name: unknown }).name) : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return '剪贴板没有允许。可以在下面贴一行。'
  return '没有读到剪贴板。可以在下面贴一行。'
}

export function isGameLogFilename(name: string): boolean {
  return /\.(txt|log|srt|vtt|ass|ssa)$/i.test(name.trim())
}

export function titleFromFilename(name: string): string {
  const base = name.split(/[/\\]/).pop()?.trim() ?? ''
  const stripped = base.replace(/\.(txt|log|srt|vtt|ass|ssa)$/i, '').trim()
  return stripped || '游戏台词'
}

export function fileImportFailure(name: string, text: string): string | null {
  if (!isGameLogFilename(name)) return '只读入 .txt、.log、.srt、.vtt、.ass 或 .ssa。'
  const prepared = prepareScriptText(text)
  if (!prepared) return '这份文件是空的。'
  if (!containsJapanese(prepared) || parseScript(prepared).length === 0) return '这段里没有可用的日文。'
  return null
}

export function decodeGameLog(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    try {
      return new TextDecoder('shift_jis').decode(bytes)
    } catch {
      return new TextDecoder('utf-8').decode(bytes)
    }
  }
}

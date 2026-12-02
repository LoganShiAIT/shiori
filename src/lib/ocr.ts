import {
  formatHttpFailure,
  isLocalAiHost,
  networkFailure,
  resolveAiSettings,
  type AiEnv,
  type AiSettings,
} from './aiExplain.ts'
import { containsJapanese } from './parseScript.ts'

export const OCR_MAX_WIDTH = 1600
export const OCR_NEEDS_MODEL = '先在「AI 接口」里记下一个能看图的模型。'
export const OCR_EMPTY = '画面里没有读到日文台词。'
export const OCR_READING = '正在识别画面台词…'

export const VISION_PROMPT = [
  '你在读一张视觉小说或 Galgame 的截图。',
  '只抽出画面里的日文台词，以及看得见的角色名。',
  '不要界面按钮，例如 Save、Load、Auto、Skip、Config、Q.Save、Backlog。',
  '每句一行。看得出角色名就写成【角色】台词，看不出就只写台词。',
  '不要翻译，不要解释，不要代码块。',
].join('')

const CHROME_LINE =
  /^(?:save|load|auto|skip|config|q\.?\s*save|q\.?\s*load|backlog|quick\s*save|log|menu|close|system)$/i

type FetchLike = (input: string, init: RequestInit) => Promise<Response>

export type OcrResult =
  | { ok: true; text: string }
  | { ok: false; reason: 'unconfigured' | 'empty' | 'error'; message: string }

export function isScreenshotFile(file: { type?: string; name?: string }): boolean {
  const type = file.type ?? ''
  if (type === 'image/png' || type === 'image/jpeg' || type === 'image/webp') return true
  return /\.(png|jpe?g|webp)$/i.test(file.name ?? '')
}

export function scaledSize(width: number, height: number, maxWidth = OCR_MAX_WIDTH): { width: number; height: number } {
  const safeWidth = Math.max(1, Math.round(width))
  const safeHeight = Math.max(1, Math.round(height))
  if (safeWidth <= maxWidth) return { width: safeWidth, height: safeHeight }
  return { width: maxWidth, height: Math.max(1, Math.round((safeHeight * maxWidth) / safeWidth)) }
}

export async function shrinkScreenshot(image: Blob, maxWidth = OCR_MAX_WIDTH): Promise<Blob> {
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') return image
  const bitmap = await createImageBitmap(image)
  try {
    const size = scaledSize(bitmap.width, bitmap.height, maxWidth)
    if (size.width === bitmap.width && size.height === bitmap.height) return image
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const context = canvas.getContext('2d')
    if (!context) return image
    context.drawImage(bitmap, 0, 0, size.width, size.height)
    const shrunk = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    return shrunk ?? image
  } finally {
    bitmap.close()
  }
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const mime = blob.type || 'image/png'
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  const step = 0x8000
  for (let index = 0; index < bytes.length; index += step) {
    binary += String.fromCharCode(...bytes.subarray(index, index + step))
  }
  return `data:${mime};base64,${btoa(binary)}`
}

export function buildVisionBody(settings: AiSettings, dataUrl: string) {
  return {
    model: settings.model,
    temperature: 0.1,
    messages: [
      { role: 'system' as const, content: VISION_PROMPT },
      {
        role: 'user' as const,
        content: [
          { type: 'text' as const, text: '读出这张画面里的日文台词。' },
          { type: 'image_url' as const, image_url: { url: dataUrl } },
        ],
      },
    ],
  }
}

function messageText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((part) => {
      if (typeof part === 'string') return part
      if (part && typeof part === 'object' && 'text' in part && typeof part.text === 'string') return part.text
      return ''
    })
    .filter(Boolean)
    .join('\n')
}

function isChromeLine(line: string): boolean {
  const parts = line
    .split(/[/|・]/)
    .map((part) => part.trim())
    .filter(Boolean)
  return parts.length > 0 && parts.every((part) => CHROME_LINE.test(part))
}

/** Drop fences, blank lines, and game-menu chrome. Leave dialogue for the script parser. */
export function normalizeOcrText(raw: string): string {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/i)
  const body = (fenced?.[1] ?? trimmed).replace(/^\uFEFF/, '')
  return body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !isChromeLine(line))
    .join('\n')
    .trim()
}

export async function recognizeDialogue(
  saved: AiSettings | null,
  dataUrl: string,
  options: { env?: AiEnv; fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<OcrResult> {
  const settings = resolveAiSettings(saved, options.env ?? {})
  if (!settings) return { ok: false, reason: 'unconfigured', message: OCR_NEEDS_MODEL }
  if (!dataUrl.startsWith('data:image/')) return { ok: false, reason: 'error', message: '这张图没有读出来。' }
  const fetchImpl = options.fetchImpl ?? fetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20000)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`
  try {
    const response = await fetchImpl(`${settings.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(buildVisionBody(settings, dataUrl)),
      signal: controller.signal,
    })
    const body = await response.text()
    if (!response.ok) return { ok: false, reason: 'error', message: formatHttpFailure(response.status, body) }
    let content = ''
    try {
      const data = JSON.parse(body) as { choices?: { message?: { content?: unknown } }[] }
      content = messageText(data.choices?.[0]?.message?.content)
    } catch {
      return { ok: false, reason: 'error', message: '连接失败。返回的不是 JSON。' }
    }
    const text = normalizeOcrText(content)
    if (!text || !containsJapanese(text)) return { ok: false, reason: 'empty', message: OCR_EMPTY }
    return { ok: true, text }
  } catch (error) {
    return { ok: false, reason: 'error', message: networkFailure(error) }
  } finally {
    clearTimeout(timer)
  }
}

export function localhostMaySkipKey(baseUrl: string): boolean {
  return isLocalAiHost(baseUrl)
}

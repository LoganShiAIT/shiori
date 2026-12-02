import { describe, expect, it } from 'vitest'
import { parseScript } from './parseScript.ts'
import {
  OCR_EMPTY,
  OCR_NEEDS_MODEL,
  VISION_PROMPT,
  buildVisionBody,
  normalizeOcrText,
  recognizeDialogue,
  scaledSize,
} from './ocr.ts'

const dataUrl = 'data:image/png;base64,abc'

describe('buildVisionBody', () => {
  it('sends the screenshot as an image_url and asks only for dialogue', () => {
    const body = buildVisionBody({ baseUrl: 'http://127.0.0.1:11434/v1', model: 'mock', apiKey: '' }, dataUrl)
    expect(body.model).toBe('mock')
    expect(body.messages[0]?.content).toBe(VISION_PROMPT)
    expect(VISION_PROMPT).toContain('Save')
    expect(VISION_PROMPT).toContain('Backlog')
    expect(VISION_PROMPT).toContain('【角色】台词')
    const parts = body.messages[1]?.content
    expect(parts?.[1]).toEqual({ type: 'image_url', image_url: { url: dataUrl } })
  })
})

describe('normalizeOcrText', () => {
  it('strips fences, chrome, and blank lines, then parses as a script', () => {
    const raw = ['```', 'Save / Load', 'Auto', '【小春】まだ、雨が降っている。', '', 'Q.Save', '窓の外は、白い。', 'Backlog', '```'].join('\n')
    const text = normalizeOcrText(raw)
    expect(text).toBe('【小春】まだ、雨が降っている。\n窓の外は、白い。')
    expect(parseScript(text)).toEqual([
      { type: 'speech', speaker: '小春', text: 'まだ、雨が降っている。' },
      { type: 'prose', text: '窓の外は、白い。' },
    ])
  })

  it('joins text parts when the model returns an array of content', async () => {
    const result = await recognizeDialogue(
      { baseUrl: 'http://127.0.0.1:11434/v1', model: 'mock', apiKey: '' },
      dataUrl,
      {
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              choices: [{ message: { content: [{ type: 'text', text: '```' }, { type: 'text', text: '【透】おかえり。' }, { type: 'text', text: '```' }] } }],
            }),
            { status: 200 },
          ),
      },
    )
    expect(result).toEqual({ ok: true, text: '【透】おかえり。' })
    if (result.ok) expect(parseScript(result.text)[0]).toEqual({ type: 'speech', speaker: '透', text: 'おかえり。' })
  })
})

describe('recognizeDialogue', () => {
  it('does not call the model when no vision endpoint is configured', async () => {
    let called = false
    const result = await recognizeDialogue(null, dataUrl, {
      env: {},
      fetchImpl: async () => {
        called = true
        throw new Error('should not run')
      },
    })
    expect(called).toBe(false)
    expect(result).toEqual({ ok: false, reason: 'unconfigured', message: OCR_NEEDS_MODEL })
  })

  it('allows a blank key on localhost and reports HTTP failures', async () => {
    let auth: string | undefined
    const ok = await recognizeDialogue({ baseUrl: 'http://127.0.0.1:11434/v1', model: 'mock', apiKey: '' }, dataUrl, {
      fetchImpl: async (_url, init) => {
        auth = new Headers(init.headers).get('Authorization') ?? undefined
        const body = JSON.parse(String(init.body)) as { messages: { content: unknown }[] }
        expect(JSON.stringify(body)).toContain('image_url')
        return new Response(JSON.stringify({ choices: [{ message: { content: '【小春】まだ、雨。' } }] }), { status: 200 })
      },
    })
    expect(auth).toBeUndefined()
    expect(ok.ok).toBe(true)
    const denied = await recognizeDialogue(
      { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk' },
      dataUrl,
      { fetchImpl: async () => new Response(JSON.stringify({ error: { message: 'no vision' } }), { status: 404 }) },
    )
    expect(denied).toEqual({ ok: false, reason: 'error', message: '连接失败（404）no vision' })
    const timedOut = await recognizeDialogue(
      { baseUrl: 'http://127.0.0.1:11434/v1', model: 'mock', apiKey: '' },
      dataUrl,
      {
        fetchImpl: async () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          throw error
        },
      },
    )
    expect(timedOut).toEqual({ ok: false, reason: 'error', message: '连接失败。超时了。' })
  })

  it('says when the picture had no Japanese dialogue', async () => {
    const result = await recognizeDialogue({ baseUrl: 'http://localhost:11434/v1', model: 'mock', apiKey: '' }, dataUrl, {
      fetchImpl: async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Save\nLoad' } }] }), { status: 200 }),
    })
    expect(result).toEqual({ ok: false, reason: 'empty', message: OCR_EMPTY })
  })
})

describe('scaledSize', () => {
  it('caps the width at 1600 and leaves smaller shots alone', () => {
    expect(scaledSize(3200, 1800)).toEqual({ width: 1600, height: 900 })
    expect(scaledSize(800, 600)).toEqual({ width: 800, height: 600 })
  })
})

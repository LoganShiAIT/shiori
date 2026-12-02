import { describe, expect, it } from 'vitest'
import {
  aiFailureNote,
  buildExplainMessages,
  completeChat,
  dialogueContext,
  dropExplainCache,
  explanationCacheKey,
  formatHttpFailure,
  isLocalAiHost,
  loadAiSettings,
  loadExplainCache,
  memoryStore,
  parseAiExplanation,
  prefillMeaning,
  readExplainCache,
  resolveAiSettings,
  saveAiSettings,
  saveExplainCache,
  testAiConnection,
  writeExplainCache,
  type CachedExplanation,
} from './aiExplain.ts'

const lines = [
  { speaker: '小春', text: 'まだいるの。' },
  { speaker: '透', text: 'うん。この空の色が、どうしても混ぜられなくて。' },
  { speaker: '小春', text: '青に白を足すと、すぐ灰色になっちゃうんだよね。' },
  { speaker: '透', text: 'そうなんだ。' },
  { speaker: '', text: '（風が吹く。）' },
]

describe('resolveAiSettings', () => {
  it('uses env defaults only when nothing has been saved', () => {
    expect(resolveAiSettings(null, {})).toBeNull()
    expect(
      resolveAiSettings(null, { baseUrl: 'https://api.openai.com/v1/', apiKey: 'sk-test', model: '' }),
    ).toEqual({
      baseUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-test',
      model: 'gpt-4o-mini',
    })
  })

  it('lets a saved override replace the env, and allows a blank key on localhost', () => {
    expect(isLocalAiHost('http://127.0.0.1:11434/v1')).toBe(true)
    expect(isLocalAiHost('http://localhost:11434/v1')).toBe(true)
    expect(isLocalAiHost('http://[::1]:11434/v1')).toBe(true)
    expect(isLocalAiHost('https://api.openai.com/v1')).toBe(false)
    expect(
      resolveAiSettings(
        { baseUrl: 'http://127.0.0.1:11434/v1/', model: 'qwen', apiKey: '' },
        { baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-env', model: 'gpt-4o-mini' },
      ),
    ).toEqual({ baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen', apiKey: '' })
    expect(
      resolveAiSettings(
        { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', apiKey: '' },
        { apiKey: 'sk-env', baseUrl: 'https://api.openai.com/v1' },
      ),
    ).toBeNull()
  })

  it('round-trips the saved settings and clears them', () => {
    const store = memoryStore()
    expect(loadAiSettings(store)).toBeNull()
    saveAiSettings(store, { baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen', apiKey: '' })
    expect(loadAiSettings(store)).toEqual({ baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen', apiKey: '' })
    saveAiSettings(store, null)
    expect(loadAiSettings(store)).toBeNull()
  })
})

describe('dialogue context', () => {
  it('sends two lines before and one line after, with speakers', () => {
    const context = dialogueContext(lines, 2)
    expect(context.before).toEqual([
      { speaker: '小春', text: 'まだいるの。' },
      { speaker: '透', text: 'うん。この空の色が、どうしても混ぜられなくて。' },
    ])
    expect(context.current).toEqual({ speaker: '小春', text: '青に白を足すと、すぐ灰色になっちゃうんだよね。' })
    expect(context.after).toEqual([{ speaker: '透', text: 'そうなんだ。' }])
    const messages = buildExplainMessages({
      surface: 'なっ',
      lemma: 'なる',
      reading: 'なる',
      pos: '动词',
      before: context.before,
      current: context.current,
      after: context.after,
    })
    expect(messages[0]?.role).toBe('system')
    expect(messages[1]?.content).toContain('小春：まだいるの。')
    expect(messages[1]?.content).toContain('透：うん。この空の色が、どうしても混ぜられなくて。')
    expect(messages[1]?.content).toContain('小春：青に白を足すと、すぐ灰色になっちゃうんだよね。')
    expect(messages[1]?.content).toContain('透：そうなんだ。')
    expect(messages[1]?.content).toContain('词典形：なる')
    expect(dialogueContext(lines, 0).before).toEqual([])
    expect(dialogueContext(lines, 0).after).toEqual([lines[1] && { speaker: '透', text: lines[1].text }])
  })
})

describe('parseAiExplanation', () => {
  it('reads JSON, fenced JSON, and plain text', () => {
    expect(parseAiExplanation('{"gloss":"留下","sense":"气味还在。","grammar":"ている 是状态还留着。"}')).toEqual({
      kind: 'sections',
      sections: { gloss: '留下', sense: '气味还在。', grammar: 'ている 是状态还留着。' },
    })
    expect(parseAiExplanation('```json\n{"gloss":"留下","sense":"","grammar":"て形"}\n```')).toEqual({
      kind: 'sections',
      sections: { gloss: '留下', sense: '', grammar: 'て形' },
    })
    expect(parseAiExplanation('气味还留在房间里。')).toEqual({ kind: 'plain', text: '气味还留在房间里。' })
    expect(parseAiExplanation('{"foo":1}')).toEqual({ kind: 'plain', text: '{"foo":1}' })
  })
})

describe('explanation cache', () => {
  it('hits the same word and misses another, and 重讲 drops the entry', () => {
    const cache = new Map<string, CachedExplanation>()
    const key = explanationCacheKey('art-room', 0, '残っ', 'qwen')
    writeExplainCache(cache, key, { kind: 'plain', text: '旧讲解' }, '2026-04-01T00:00:00.000Z')
    expect(readExplainCache(cache, key)?.parsed).toEqual({ kind: 'plain', text: '旧讲解' })
    expect(readExplainCache(cache, explanationCacheKey('art-room', 0, '雨', 'qwen'))).toBeNull()
    expect(readExplainCache(cache, explanationCacheKey('art-room', 1, '残っ', 'qwen'))).toBeNull()
    expect(readExplainCache(cache, explanationCacheKey('art-room', 0, '残っ', 'other'))).toBeNull()
    dropExplainCache(cache, key)
    expect(readExplainCache(cache, key)).toBeNull()
    const store = memoryStore()
    writeExplainCache(cache, key, { kind: 'sections', sections: { gloss: '留下', sense: '还在。', grammar: 'て形' } }, '2026-04-01T00:00:00.000Z')
    saveExplainCache(store, cache)
    expect(readExplainCache(loadExplainCache(store), key)?.parsed).toEqual({
      kind: 'sections',
      sections: { gloss: '留下', sense: '还在。', grammar: 'て形' },
    })
  })
})

describe('prefillMeaning', () => {
  it('uses the scene gloss until the learner edits the field', () => {
    expect(prefillMeaning('留下', null, null)).toBe('留下')
    expect(prefillMeaning('留下', '气味还留着', '留下')).toBe('气味还留着')
    expect(prefillMeaning('留下', '气味还留着', null)).toBe('气味还留着')
    expect(prefillMeaning('留下', '气味还留着', '我改过')).toBe('我改过')
  })
})

describe('completeChat', () => {
  const settings = { baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen', apiKey: '' }

  it('omits the key on localhost and reports the HTTP status', async () => {
    let auth: string | undefined
    const ok = await completeChat(settings, [{ role: 'user', content: 'ping' }], {
      maxTokens: 1,
      fetchImpl: async (_url, init) => {
        auth = new Headers(init.headers).get('Authorization') ?? undefined
        return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 })
      },
    })
    expect(auth).toBeUndefined()
    expect(ok).toEqual({ ok: true, content: 'ok' })
    const denied = await testAiConnection(
      { ...settings, baseUrl: 'https://api.openai.com/v1', apiKey: 'sk' },
      async () => new Response(JSON.stringify({ error: { message: 'invalid key' } }), { status: 401 }),
    )
    expect(denied.ok).toBe(false)
    if (!denied.ok) expect(denied.message).toBe('连接失败（401）invalid key')
    expect(formatHttpFailure(404, '')).toBe('连接失败（404）')
    const down = await testAiConnection(settings, async () => {
      throw new Error('Failed to fetch')
    })
    expect(down).toEqual({ ok: false, message: '连接失败。Failed to fetch' })
    expect(aiFailureNote('连接失败（401）invalid key')).toBe('语境讲解没有写成。连接失败（401）invalid key')
  })

  it('treats a successful ping as 已连通', async () => {
    const result = await testAiConnection(settings, async () => {
      return new Response(JSON.stringify({ choices: [{ message: { content: '' } }] }), { status: 200 })
    })
    expect(result).toEqual({ ok: true, message: '已连通' })
  })
})

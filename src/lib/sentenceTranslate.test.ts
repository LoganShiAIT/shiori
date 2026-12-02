import { describe, expect, it } from 'vitest'
import { dialogueContext, type CachedExplanation } from './aiExplain.ts'
import { draftSentenceCard } from './cards.ts'
import type { AnalyzedToken } from './tokens.ts'
import {
  TRANSLATE_OPEN,
  TRANSLATE_UNCONFIGURED,
  buildTranslateMessages,
  parseTranslation,
  sentenceCardMeaning,
  translateButtonLabel,
  translateSentence,
  translationCacheKey,
  translationFailure,
} from './sentenceTranslate.ts'

const lines = [
  { speaker: '小春', text: 'まだいるの。' },
  { speaker: '透', text: 'うん。この空の色が、どうしても混ぜられなくて。' },
  { speaker: '小春', text: '青に白を足すと、すぐ灰色になっちゃうんだよね。' },
  { speaker: '透', text: 'そうなんだ。' },
]

const settings = { baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen', apiKey: '' }

function token(surface: string): AnalyzedToken {
  return {
    surface,
    lemma: surface,
    reading: 'よみ',
    pos: '名詞',
    posDetail: '一般',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: [{ text: surface }],
    clickable: true,
  }
}

describe('sentence translation', () => {
  it('asks for one spoken line and carries the speakers around it', () => {
    const context = dialogueContext(lines, 2)
    const messages = buildTranslateMessages(context)
    expect(messages[0]?.content).toContain('一句')
    expect(messages[0]?.content).toContain('不要标题')
    expect(messages[1]?.content).toContain('小春：まだいるの。')
    expect(messages[1]?.content).toContain('透：うん。この空の色が、どうしても混ぜられなくて。')
    expect(messages[1]?.content).toContain('小春：青に白を足すと、すぐ灰色になっちゃうんだよね。')
    expect(messages[1]?.content).toContain('透：そうなんだ。')
    expect(messages[1]?.content).toContain('请只翻译「当前」这一句。')
    expect(translateButtonLabel('idle')).toBe('译这句')
    expect(translateButtonLabel('shown')).toBe('藏译文')
    expect(translateButtonLabel('hidden')).toBe('译文')
    expect(TRANSLATE_OPEN).toBe('打开 AI 接口')
  })

  it('reuses a cached sentence and asks again only on 重译', async () => {
    const cache = new Map<string, CachedExplanation>()
    const context = dialogueContext(lines, 2)
    let calls = 0
    const fetchImpl = async () => {
      calls += 1
      return new Response(JSON.stringify({ choices: [{ message: { content: '一加白就灰了呀。' } }] }), { status: 200 })
    }
    const first = await translateSentence({ settings, scriptId: 'art-room', lineIndex: 2, text: lines[2]!.text, ...context, cache, fetchImpl })
    const second = await translateSentence({ settings, scriptId: 'art-room', lineIndex: 2, text: lines[2]!.text, ...context, cache, fetchImpl })
    expect(first).toEqual({ ok: true, text: '一加白就灰了呀。', cached: false })
    expect(second).toEqual({ ok: true, text: '一加白就灰了呀。', cached: true })
    expect(calls).toBe(1)
    expect(translationCacheKey('art-room', 2, lines[2]!.text, 'qwen')).not.toBe(
      translationCacheKey('art-room', 2, '別の文。', 'qwen'),
    )
    const again = await translateSentence({
      settings,
      scriptId: 'art-room',
      lineIndex: 2,
      text: lines[2]!.text,
      ...context,
      cache,
      force: true,
      fetchImpl: async () => new Response(JSON.stringify({ choices: [{ message: { content: '## 译文\n白一进去就灰掉了。' } }] }), { status: 200 }),
    })
    expect(again).toEqual({ ok: true, text: '白一进去就灰掉了。', cached: false })
    expect(calls).toBe(1)
    expect(parseTranslation('```\n「还在呀。」\n解释很多\n```')).toBe('还在呀。')
  })

  it('refuses to invent a translation when the interface is missing, slow, or wrong', async () => {
    const cache = new Map<string, CachedExplanation>()
    const context = dialogueContext(lines, 0)
    const missing = await translateSentence({
      settings: null,
      scriptId: 'art-room',
      lineIndex: 0,
      text: lines[0]!.text,
      ...context,
      cache,
      fetchImpl: async () => {
        throw new Error('should not fetch')
      },
    })
    expect(missing).toEqual({ ok: false, message: TRANSLATE_UNCONFIGURED, unconfigured: true })
    const slow = await translateSentence({
      settings,
      scriptId: 'art-room',
      lineIndex: 0,
      text: lines[0]!.text,
      ...context,
      cache,
      timeoutMs: 15,
      fetchImpl: (_url, init) => new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))),
    })
    expect(slow.ok).toBe(false)
    if (!slow.ok) expect(slow.message).toBe(translationFailure('连接失败。超时了。'))
    expect(cache.size).toBe(0)
    const denied = await translateSentence({
      settings,
      scriptId: 'art-room',
      lineIndex: 0,
      text: lines[0]!.text,
      ...context,
      cache,
      fetchImpl: async () => new Response(JSON.stringify({ error: { message: 'invalid key' } }), { status: 401 }),
    })
    expect(denied).toEqual({ ok: false, message: translationFailure('连接失败（401）invalid key') })
    expect([...cache.values()]).toEqual([])
  })

  it('fills the sentence card meaning unless the learner already edited it', () => {
    const draft = draftSentenceCard({
      tokens: [token('窓')],
      sentence: '窓の外は、薄い雲。',
      speaker: '',
      scriptTitle: '図工室の窓',
      lineIndex: 0,
      deckId: 'shiori',
    })
    const translation = '窗外是薄云。'
    expect(sentenceCardMeaning(draft.meaning, translation, null)).toBe(translation)
    expect(sentenceCardMeaning(draft.meaning, translation, draft.meaning)).toBe(translation)
    expect(sentenceCardMeaning(draft.meaning, translation, '我改过的句意')).toBe('我改过的句意')
    expect(sentenceCardMeaning(draft.meaning, null, null)).toBe(draft.meaning)
    expect(sentenceCardMeaning(draft.meaning, '  ', ' ')).toBe(draft.meaning)
  })
})

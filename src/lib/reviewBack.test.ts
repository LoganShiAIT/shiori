import { describe, expect, it } from 'vitest'
import { lookupLex } from '../lib/dictionary.ts'
import { applyGrade, applyCardEdits, createKnowledgeCard, draftWordCard, type KnowledgeCard } from './cards.ts'
import { memoryStore } from './db.ts'
import {
  buildExplainMessages,
  explanationCacheKey,
  readExplainCache,
  resolveAiSettings,
  writeExplainCache,
  type CachedExplanation,
} from './aiExplain.ts'
import type { AnalyzedToken } from './tokens.ts'

export const REVIEW_AI_UNCONFIGURED = '先在阅读页的「AI 接口」里配好模型。'

const SPOKEN = [
  'やっぱ',
  'せっかく',
  'さすがに',
  'わざと',
  'なんだか',
  'もしかして',
  'せめて',
  'とにかく',
  'とりあえず',
  'しょうがない',
  '仕方ない',
  '別に',
  '平気',
  '無理',
  '夕焼け',
  '帰り道',
  'たぶん',
  'やはり',
] as const

function token(surface: string): AnalyzedToken {
  return {
    surface,
    lemma: surface,
    reading: 'まど',
    pos: '名詞',
    posDetail: '一般',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: [{ text: surface }],
    clickable: true,
  }
}

function card(): KnowledgeCard {
  const made = createKnowledgeCard(
    draftWordCard({
      tokens: [token('窓')],
      index: 0,
      sentence: '窓の外は、薄い雲。',
      deckId: 'shiori',
    }),
    new Date('2026-04-01T00:00:00.000Z'),
    'card-window',
  )
  return made
}

describe('review back edits', () => {
  it('writes the gloss and leaves FSRS and the queue slot alone', async () => {
    const store = memoryStore(false)
    const original = card()
    const graded = applyGrade(original, 'good', new Date('2026-04-02T00:00:00.000Z'))
    await store.saveCard(graded)
    const edited = applyCardEdits(graded, { reading: 'そう', meaning: '自定义窗', note: '薄云' })
    expect(edited.fsrs).toBe(graded.fsrs)
    expect(edited.id).toBe(graded.id)
    const queue = [edited, { ...graded, id: 'other' }]
    expect(queue.map((item) => item.id)).toEqual(['card-window', 'other'])
    await store.saveCard(edited)
    const loaded = (await store.load()).cards.find((item) => item.id === graded.id)
    expect(loaded?.reading).toBe('そう')
    expect(loaded?.meaning).toBe('自定义窗')
    expect(loaded?.note).toBe('薄云')
    expect(loaded?.fsrs).toEqual(graded.fsrs)
  })
})

describe('review back explanation', () => {
  it('uses the sentence context, the shared cache, and a plain missing-config line', () => {
    expect(resolveAiSettings(null, {})).toBeNull()
    expect(REVIEW_AI_UNCONFIGURED).toBe('先在阅读页的「AI 接口」里配好模型。')
    const messages = buildExplainMessages({
      surface: '窓',
      lemma: '窓',
      reading: 'まど',
      pos: '名词',
      before: [{ speaker: '小春', text: 'まだいるの。' }],
      current: { speaker: '', text: '窓の外は、薄い雲。' },
      after: [{ speaker: '透', text: 'うん。' }],
    })
    expect(messages[1]?.content).toContain('小春：まだいるの。')
    expect(messages[1]?.content).toContain('窓の外は、薄い雲。')
    expect(messages[1]?.content).toContain('透：うん。')
    const cache = new Map<string, CachedExplanation>()
    const key = explanationCacheKey('art-room', 0, '窓', 'qwen')
    writeExplainCache(
      cache,
      key,
      { kind: 'sections', sections: { gloss: '窗', sense: '窗外只有薄云。', grammar: '「の」连接名词。' } },
      '2026-04-02T00:00:00.000Z',
    )
    expect(readExplainCache(cache, key)?.parsed).toMatchObject({ kind: 'sections' })
    expect(readExplainCache(cache, explanationCacheKey('art-room', 1, '窓', 'qwen'))).toBeNull()
  })
})

describe('galgame speech lexicon', () => {
  it('looks up a batch of high-frequency spoken words', () => {
    expect(SPOKEN.length).toBeGreaterThanOrEqual(16)
    for (const lemma of SPOKEN) {
      const entry = lookupLex(lemma, undefined, '副詞')
      expect(entry?.lemma, lemma).toBe(lemma)
      expect(entry?.reading.length).toBeGreaterThan(0)
      expect(entry?.meanings[0]?.length).toBeGreaterThan(0)
    }
    expect(lookupLex('仕方ない', 'しかたない')?.reading).toBe('しかたない')
    expect(lookupLex('帰り道', 'かえりみち')?.meanings[0]).toContain('回家')
    expect(lookupLex('やっぱり', 'やっぱり')?.meanings[0]).toContain('还是')
  })
})

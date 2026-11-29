import * as kuromoji from 'kuromoji'
import { beforeAll, describe, expect, it } from 'vitest'
import { explainLocally, explanationWithMeaning } from './explain.ts'
import { analyzeLine, refineTokens, type AnalyzedToken, type RawToken } from './tokens.ts'

let tokenize: (text: string) => RawToken[]

beforeAll(async () => {
  const dicPath = decodeURIComponent(new URL('../../node_modules/kuromoji/dict', import.meta.url).pathname)
  const tokenizer = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((resolve, reject) => {
    kuromoji.builder({ dicPath }).build((err, built) => {
      if (err || !built) reject(err ?? new Error('kuromoji'))
      else resolve(built)
    })
  })
  tokenize = (text) => tokenizer.tokenize(text)
})

describe('analyzeLine', () => {
  it('gives 補習 its reading and ruby', () => {
    const tokens = analyzeLine(tokenize, '今日の補習、サボるつもりだった。')
    const word = tokens.find((token) => token.lemma === '補習')
    expect(word?.reading).toBe('ほしゅう')
    expect(word?.segments).toEqual([{ text: '補習', ruby: 'ほしゅう' }])
  })

  it('aligns okurigana on 描き', () => {
    const tokens = analyzeLine(tokenize, '透が描きたい空を、見てみたい。')
    const word = tokens.find((token) => token.lemma === '描く')
    expect(word?.surface).toBe('描き')
    expect(word?.segments[0]).toEqual({ text: '描', ruby: 'えが' })
    expect(word?.segments.map((segment) => segment.text).join('')).toBe('描き')
  })

  it('retags みたい after て as the desire to try', () => {
    const tokens = analyzeLine(tokenize, '私も見てみたいだけ。')
    const word = tokens.find((token) => token.surface === 'みたい')
    expect(word?.lemma).toBe('みる')
    expect(word?.posDetail).toBe('てみたい')
  })
})

describe('explainLocally', () => {
  it('explains は as a topic marker', () => {
    const tokens = analyzeLine(tokenize, '先生は、もう職員室に戻ったよ。')
    const index = tokens.findIndex((token) => token.surface === 'は')
    const text = explainLocally(tokens, index)
    expect(text).toContain('话题')
    expect(text).toContain('先生')
  })

  it('explains られなく as inability', () => {
    const tokens = analyzeLine(tokenize, 'どうしても混ぜられなくて。')
    const index = tokens.findIndex((token) => token.surface.startsWith('られ'))
    const text = explainLocally(tokens, index)
    expect(text).toContain('做不到')
  })

  it('explains ちゃう as てしまう', () => {
    const tokens = analyzeLine(tokenize, '灰色になっちゃうんだよね。')
    const index = tokens.findIndex((token) => token.lemma === 'ちゃう')
    expect(explainLocally(tokens, index)).toContain('てしまう')
  })

  it('uses the dictionary gloss for 補習', () => {
    const tokens = analyzeLine(tokenize, '今日の補習、サボるつもりだった。')
    const index = tokens.findIndex((token) => token.lemma === '補習')
    const text = explainLocally(tokens, index)
    expect(text).toContain('补习')
    expect(text).toContain('ほしゅう')
  })

  it('follows the card gloss when the learner rewrites 释义', () => {
    const stored = '「一緒」（いっしょ），名词。一起。常接「に」。'
    expect(explanationWithMeaning(stored, '一块儿')).toBe('「一緒」（いっしょ），名词。一块儿。常接「に」。')
    expect(explanationWithMeaning(stored, '一块儿')).not.toContain('一起')
    expect(explanationWithMeaning(stored, '一起')).toBe(stored)
    expect(explanationWithMeaning('整句卡片。正面先不给读音。', '一块儿')).toBe('整句卡片。正面先不给读音。')
    const card = {
      explanation: stored,
      meaning: '一块儿',
      fsrs: { reps: 4 },
    }
    expect(explanationWithMeaning(card.explanation, card.meaning)).toContain('一块儿')
    expect(card.fsrs.reps).toBe(4)
  })
})

describe('refineTokens', () => {
  it('leaves ordinary tokens alone', () => {
    const token: AnalyzedToken = {
      surface: '空',
      lemma: '空',
      reading: 'そら',
      pos: '名詞',
      posDetail: '一般',
      conjugatedType: '*',
      conjugatedForm: '*',
      segments: [{ text: '空', ruby: 'そら' }],
      clickable: true,
    }
    expect(refineTokens([token])[0]?.lemma).toBe('空')
  })
})

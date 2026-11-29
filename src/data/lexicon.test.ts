import * as kuromoji from 'kuromoji'
import { beforeAll, describe, expect, it } from 'vitest'
import { SAMPLES } from './samples.ts'
import { isContentWord } from '../lib/deckActions.ts'
import { lookupLex } from '../lib/dictionary.ts'
import { glossLine } from '../lib/explain.ts'
import { readingSpeech, speechRequest } from '../lib/speech.ts'
import { analyzeLine, sentenceReading, type RawToken } from '../lib/tokens.ts'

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

function glossAt(text: string, surface: string): { reading: string; gloss: string } {
  const tokens = analyzeLine(tokenize, text)
  const token = tokens.find((item) => item.surface === surface || item.lemma === surface)
  if (!token) throw new Error(`missing ${surface}`)
  const entry = lookupLex(token.lemma, token.reading, token.pos, token.posDetail)
  if (!entry) throw new Error(`no lexicon ${token.lemma}`)
  return { reading: entry.reading, gloss: glossLine(token, entry.meanings) }
}

describe('sample lexicon', () => {
  it('reads 一ヶ月 as いっかげつ, and leaves ヶ月 alone', () => {
    const line = 'どれくらい。一ヶ月？　それとも、もっと。'
    const token = analyzeLine(tokenize, line).find((item) => item.surface === '一ヶ月')
    expect(token?.reading).toBe('いっかげつ')
    expect(token?.reading).not.toBe('いちかげつ')
    expect(token?.segments.map((segment) => segment.ruby).filter(Boolean)).toEqual(['いっ', 'げつ'])
    const hem = analyzeLine(tokenize, '風が、コートの裾を鳴らす。')
    expect(hem.find((item) => item.surface === '裾')?.reading).toBe('すそ')
    expect(hem.find((item) => item.lemma === '鳴らす')?.reading).toBe('ならす')
    expect(analyzeLine(tokenize, '終電、来ちゃう。').find((item) => item.surface === '終電')?.reading).toBe('しゅうでん')
    const bare = analyzeLine(tokenize, 'ヶ月。').find((item) => item.surface === 'ヶ月')
    expect(bare?.reading).toBe('かげつ')
    expect(bare?.reading).not.toBe('いっかげつ')
  })

  it('reads 背表紙 as せびょうし, and leaves 表紙 alone as ひょうし', () => {
    const line = '段ボールの背表紙を照らしている。'
    const spine = analyzeLine(tokenize, line).find((token) => token.surface === '背表紙')
    expect(spine?.reading).toBe('せびょうし')
    expect(spine?.segments.map((segment) => segment.ruby).filter(Boolean)).toEqual(['せびょうし'])
    const cover = analyzeLine(tokenize, '本の表紙。').find((token) => token.surface === '表紙')
    expect(cover?.reading).toBe('ひょうし')
    const shop = analyzeLine(tokenize, '古本屋の二階。')
    expect(shop.find((token) => token.surface === '古本屋')?.reading).toBe('ふるほんや')
    expect(shop.find((token) => token.surface === '二')?.reading).toBe('に')
    expect(shop.find((token) => token.surface === '階')?.reading).toBe('かい')
  })

  it('gives each bundled manuscript a Chinese gloss and a reading', () => {
    expect(glossAt('もう職員室に戻ったよ。', '職員')).toEqual({ reading: 'しょくいん', gloss: '职员' })
    expect(glossAt('絵の具の匂いがまだ残っている。', '絵の具')).toEqual({ reading: 'えのぐ', gloss: '颜料' })
    expect(glossAt('終電、来ちゃう。', '終電')).toEqual({ reading: 'しゅうでん', gloss: '末班电车' })
    expect(glossAt('手紙、書くよ。', '手紙')).toEqual({ reading: 'てがみ', gloss: '信' })
    expect(glossAt('このホームで空を見ること。', 'ホーム')).toEqual({ reading: 'ほーむ', gloss: '站台' })
    expect(glossAt('この著者、授業で名前だけ出てきたんです。', '著者')).toEqual({ reading: 'ちょしゃ', gloss: '作者' })
    expect(glossAt('立ち読みは、この店の隠れた入り口だから。', '立ち読み')).toEqual({ reading: 'たちよみ', gloss: '站着翻书' })
    expect(glossAt('濡れた傘を畳んでいる。', '傘')).toEqual({ reading: 'かさ', gloss: '伞' })
    expect(glossAt('バス停の屋根の下で。', 'バス停')).toEqual({ reading: 'ばすてい', gloss: '公共汽车站' })
    expect(glossAt('そうなんだ。', 'ん')).toEqual({ reading: 'ん', gloss: '说明语气' })
    expect(glossAt('うん。一緒にいよう。', '一緒')).toEqual({ reading: 'いっしょ', gloss: '一起' })
    expect(glossAt('色を足すのは、失敗がこわいんだ。', '失敗')).toEqual({ reading: 'しっぱい', gloss: '失败' })
    expect(glossAt('色を足すのは、失敗がこわいんだ。', '足す')).toEqual({ reading: 'たす', gloss: '添加' })
    expect(glossAt('紙はもう一枚ある。', '枚')).toEqual({ reading: 'まい', gloss: '张' })
    expect(glossAt('今日の補習、サボるつもりだったんだけど。', '補習')).toEqual({ reading: 'ほしゅう', gloss: '课外补习' })
    expect(glossAt('この絵が乾くまで、ここにいよ。', '乾く')).toEqual({ reading: 'かわく', gloss: '变干' })
    expect(glossAt('寂しいよ。でも、寂しいまま覚えておく。', '寂しい')).toEqual({ reading: 'さびしい', gloss: '寂寞' })
    expect(glossAt('古本屋の二階。', '古本屋')).toEqual({ reading: 'ふるほんや', gloss: '旧书店' })
    expect(glossAt('蓮の靴、もうびしょびしょ。', '蓮')).toEqual({ reading: 'れん', gloss: '莲' })
    const ren = analyzeLine(tokenize, '蓮の靴、もうびしょびしょ。').find((token) => token.surface === '蓮')
    const under = analyzeLine(tokenize, 'バス停の屋根の下で。').find((token) => token.surface === '下')
    const gate = analyzeLine(tokenize, 'この店の隠れた入り口だから。').find((token) => token.surface === '入り口')
    expect(ren?.reading).toBe('れん')
    expect(under?.reading).toBe('した')
    expect(gate?.reading).toBe('いりぐち')
  })

  it('reads あと十分 as ten minutes, and leaves 十分 meaning enough', () => {
    const line = 'あと十分。時計を見て。'
    const minutes = analyzeLine(tokenize, line).find((token) => token.surface === '十分')
    expect(minutes?.reading).toBe('じゅっぷん')
    expect(minutes?.segments.map((segment) => segment.ruby).filter(Boolean)).toEqual(['じゅっぷん'])
    const enough = analyzeLine(tokenize, 'これで十分だ。').find((token) => token.surface === '十分')
    expect(enough?.reading).toBe('じゅうぶん')
    expect(enough?.reading).not.toBe('じゅっぷん')
    expect(analyzeLine(tokenize, '一分待って。').find((token) => token.surface === '一分')?.reading).toBe('いっぷん')
    expect(analyzeLine(tokenize, '三分だけ。').find((token) => token.surface === '三分')?.reading).toBe('さんぷん')
    expect(analyzeLine(tokenize, '五分前。').find((token) => token.surface === '五分')?.reading).toBe('ごふん')
    const share = analyzeLine(tokenize, '自分の分。').find((token) => token.surface === '分')
    expect(share?.reading).not.toBe('じゅっぷん')
    for (const sample of SAMPLES) {
      for (const row of sample.lines) {
        if (!row.text.includes('十分')) continue
        const found = analyzeLine(tokenize, row.text).find((token) => token.surface === '十分')
        expect(found?.reading).toBe('じゅっぷん')
      }
    }
  })

  it('reads 二人 as ふたり when the sentence is counting people', () => {
    const line = '二人は濡れた傘を畳んでいる。'
    const pair = analyzeLine(tokenize, line).find((token) => token.surface === '二人')
    expect(pair?.reading).toBe('ふたり')
    expect(pair?.segments.map((segment) => segment.ruby).filter(Boolean)).toEqual(['ふたり'])
    const wrapped = analyzeLine(tokenize, '（雨。バス停の屋根の下で、二人は濡れた傘を畳んでいる。）').find(
      (token) => token.surface === '二人',
    )
    expect(wrapped?.reading).toBe('ふたり')
    for (const sample of SAMPLES) {
      for (const row of sample.lines) {
        if (!row.text.includes('二人')) continue
        const found = analyzeLine(tokenize, row.text).find((token) => token.surface === '二人')
        expect(found?.reading).toBe('ふたり')
      }
    }
    const floor = analyzeLine(tokenize, '古本屋の二階。')
    expect(floor.some((token) => token.reading === 'ふたり')).toBe(false)
    expect(floor.find((token) => token.surface === '二')?.reading).toBe('に')
    expect(floor.find((token) => token.surface === '階')?.reading).toBe('かい')
    const portions = analyzeLine(tokenize, '二人前。')
    expect(portions.some((token) => token.reading === 'ふたり')).toBe(false)
    expect(portions.find((token) => token.surface === '二')?.reading).toBe('に')
  })

  it('speaks the ruby reading for 朗读 and 读这句', () => {
    function spoken(line: string, surface: string) {
      const tokens = analyzeLine(tokenize, line)
      const word = tokens.find((token) => token.surface === surface || token.lemma === surface)
      if (!word) throw new Error(`missing ${surface}`)
      return {
        word: speechRequest(readingSpeech(word.reading, word.lemma), true)?.text,
        sentence: speechRequest(sentenceReading(tokens), true)?.text,
      }
    }

    const minutes = spoken('あと十分。時計を見て。', '十分')
    expect(minutes.word).toBe('じゅっぷん')
    expect(minutes.sentence).toBe('あとじゅっぷん。とけいをみて。')
    expect(minutes.sentence).not.toContain('じゅうぶん')
    expect(minutes.sentence).not.toContain('じゅうふん')

    const pair = spoken('（雨。バス停の屋根の下で、二人は濡れた傘を畳んでいる。）', '二人')
    expect(pair.word).toBe('ふたり')
    expect(pair.sentence).toBe('（あめ。ばすていのやねのしたで、ふたりはぬれたかさをたたんでいる。）')
    expect(pair.sentence).toContain('ばすていのやねのしたで、')
    expect(pair.sentence).not.toContain('ににん')

    const month = spoken('どれくらい。一ヶ月？　それとも、もっと。', '一ヶ月')
    expect(month.word).toBe('いっかげつ')
    expect(month.sentence).toBe('どれくらい。いっかげつ？それとも、もっと。')
    expect(month.sentence).not.toContain('いちかげつ')

    const spine = spoken('（古本屋の二階。埃っぽい光が、段ボールの背表紙を照らしている。）', '背表紙')
    expect(spine.word).toBe('せびょうし')
    expect(spine.sentence).toBe('（ふるほんやのにかい。ほこりっぽいひかりが、だんぼーるのせびょうしをてらしている。）')
    expect(spine.sentence).toContain('ほこりっぽいひかりが、')
    expect(spine.sentence).not.toContain('ひょうし')

    expect(spoken('蓮の靴、もうびしょびしょ。', '蓮').word).toBe('れん')
    expect(spoken('この店の隠れた入り口だから。', '入り口').word).toBe('いりぐち')
    expect(spoken('終電、来ちゃう。', '終電').word).toBe('しゅうでん')
    expect(spoken('色を足すのは、失敗がこわいんだ。', '失敗').word).toBe('しっぱい')
    expect(spoken('うん。一緒にいよう。', '一緒').word).toBe('いっしょ')
  })

  it('does not leave a content word as raw tokenizer output', () => {
    const bare: string[] = []
    for (const sample of SAMPLES) {
      for (const line of sample.lines) {
        for (const token of analyzeLine(tokenize, line.text)) {
          if (!isContentWord(token)) continue
          const entry = lookupLex(token.lemma, token.reading, token.pos, token.posDetail)
          const gloss = glossLine(token, entry?.meanings)
          const han = /[\u4e00-\u9fff]/.test(gloss)
          if (!entry?.reading || !han || gloss.includes('读作')) {
            bare.push(`${sample.id} ${token.lemma} ${gloss}`)
          }
        }
      }
    }
    expect(bare).toEqual([])
  })
})

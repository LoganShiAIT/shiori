import * as kuromoji from 'kuromoji'
import { beforeAll, describe, expect, it } from 'vitest'
import { GALGAME } from '../data/galgame.ts'
import { LEXICON } from '../data/lexicon.ts'
import { draftWordCard, prefillNewWord } from './cards.ts'
import { lookupToken } from './dictionary.ts'
import { conjugationLabel, inflectedWriting, morphologyFor, reviewBackUsage, usageNote } from './morphology.ts'
import { analyzeLine, type AnalyzedToken, type RawToken } from './tokens.ts'

function token(partial: Partial<AnalyzedToken> & Pick<AnalyzedToken, 'surface' | 'lemma'>): AnalyzedToken {
  return {
    reading: '',
    pos: '動詞',
    posDetail: '自立',
    conjugatedType: '五段・ラ行',
    conjugatedForm: '基本形',
    segments: [{ text: partial.surface }],
    clickable: true,
    ...partial,
  }
}

describe('conjugationLabel', () => {
  it('names godan past, ichidan potential-negative, and i-adjective renyokei', () => {
    const modotta = token({ surface: '戻っ', lemma: '戻る', conjugatedForm: '連用タ接続' })
    expect(conjugationLabel(modotta, [token({ surface: 'た', lemma: 'た', pos: '助動詞', conjugatedType: '特殊・タ', conjugatedForm: '基本形' })])).toBe(
      '五段动词 · 过去/完了',
    )
    const maze = token({
      surface: '混ぜ',
      lemma: '混ぜる',
      conjugatedType: '一段',
      conjugatedForm: '未然形',
    })
    const rareru = token({ surface: 'られ', lemma: 'られる', conjugatedType: '一段', conjugatedForm: '未然形', posDetail: '接尾' })
    const nai = token({ surface: 'なく', lemma: 'ない', pos: '助動詞', conjugatedType: '特殊・ナイ', conjugatedForm: '連用テ接続' })
    expect(conjugationLabel(maze, [rareru, nai])).toBe('一段动词 · 否定/可能')
    const kowai = token({
      surface: 'こわかっ',
      lemma: 'こわい',
      pos: '形容詞',
      conjugatedType: '形容詞・アウオ段',
      conjugatedForm: '連用タ接続',
    })
    expect(conjugationLabel(kowai, [])).toBe('い形容词 · 连用形')
    const dictionary = token({ surface: '戻る', lemma: '戻る' })
    expect(conjugationLabel(dictionary, [])).toBeNull()
  })

  it('calls the te-form a て形 when ちゃう or ている follows, not past', () => {
    const nat = token({ surface: 'なっ', lemma: 'なる', conjugatedForm: '連用タ接続' })
    const chau = token({ surface: 'ちゃう', lemma: 'ちゃう', conjugatedType: '五段・ワ行促音便' })
    expect(conjugationLabel(nat, [chau])).toBe('五段动词 · て形')
    const fur = token({ surface: '降っ', lemma: '降る', conjugatedForm: '連用タ接続' })
    const te = token({ surface: 'て', lemma: 'て', pos: '助詞', posDetail: '接続助詞', conjugatedType: '*', conjugatedForm: '*' })
    const iru = token({ surface: 'いる', lemma: 'いる', conjugatedType: '一段' })
    expect(conjugationLabel(fur, [te, iru])).toBe('五段动词 · て形')
  })
})

describe('usageNote', () => {
  const verb = (surface: string, lemma: string, form = '連用タ接続') =>
    token({ surface, lemma, conjugatedForm: form })
  const part = (surface: string, lemma = surface, detail = '接続助詞') =>
    token({ surface, lemma, pos: '助詞', posDetail: detail, conjugatedType: '*', conjugatedForm: '*' })
  const aux = (surface: string, lemma: string) =>
    token({ surface, lemma, pos: '助動詞', conjugatedType: '特殊・タ', conjugatedForm: '基本形' })

  it('finds colloquial patterns that include the clicked token', () => {
    const chau = [verb('なっ', 'なる'), verb('ちゃう', 'ちゃう', '基本形'), part('よ', 'よ', '終助詞'), part('ね', 'ね', '終助詞')]
    expect(usageNote(chau, 0)).toContain('ちゃう')
    expect(usageNote(chau, 1)).toContain('てしまう')
    expect(usageNote(chau, 3)).toContain('よね')

    const teiru = [verb('降っ', '降る'), part('て'), verb('いる', 'いる', '基本形')]
    expect(usageNote(teiru, 0)).toContain('ている')
    expect(usageNote(teiru, 2)).toContain('ている')

    const teru = [verb('降っ', '降る'), verb('てる', 'てる', '基本形'), part('ね', 'ね', '終助詞')]
    expect(usageNote(teru, 0)).toContain('てる')

    const naide = [verb('怖がら', '怖がる', '未然形'), aux('ない', 'ない'), part('で', 'で', '終助詞')]
    expect(usageNote(naide, 0)).toContain('ないで')

    const oku = [verb('覚え', '覚える', '連用形'), part('て'), verb('おく', 'おく', '基本形')]
    expect(usageNote(oku, 0)).toContain('ておく')

    const mama = [token({ surface: '寂しい', lemma: '寂しい', pos: '形容詞', conjugatedType: '形容詞・イ段' }), token({ surface: 'まま', lemma: 'まま', pos: '名詞', conjugatedType: '*', conjugatedForm: '*' })]
    expect(usageNote(mama, 0)).toContain('まま')
    expect(usageNote(mama, 1)).toContain('まま')

    const ppoi = [token({ surface: '子供', lemma: '子供', pos: '名詞', conjugatedType: '*', conjugatedForm: '*' }), token({ surface: 'っぽい', lemma: 'っぽい', pos: '形容詞', conjugatedType: '形容詞・イ段' })]
    expect(usageNote(ppoi, 1)).toContain('っぽい')

    const tsumori = [verb('サボる', 'サボる', '基本形'), token({ surface: 'つもり', lemma: 'つもり', pos: '名詞', conjugatedType: '*', conjugatedForm: '*' })]
    expect(usageNote(tsumori, 0)).toContain('つもり')

    const ndakedo = [
      token({ surface: 'ん', lemma: 'ん', pos: '名詞', conjugatedType: '*', conjugatedForm: '*' }),
      aux('だ', 'だ'),
      part('けど'),
    ]
    expect(usageNote(ndakedo, 0)).toContain('んだけど')

    const nda = [token({ surface: 'こわい', lemma: 'こわい', pos: '形容詞', conjugatedType: '形容詞・アウオ段' }), token({ surface: 'ん', lemma: 'ん', pos: '名詞', conjugatedType: '*', conjugatedForm: '*' }), aux('だ', 'だ')]
    expect(usageNote(nda, 0)).toContain('んだ')
    expect(usageNote(nda, 0)).not.toContain('んだけど')
  })

  it('does not hang a sentence-final particle on an unrelated noun', () => {
    const line = [
      token({ surface: '雨', lemma: '雨', pos: '名詞', conjugatedType: '*', conjugatedForm: '*' }),
      part('が', 'が', '格助詞'),
      verb('降っ', '降る'),
      part('て'),
      verb('いる', 'いる', '基本形'),
    ]
    expect(usageNote(line, 0)).toBeNull()
  })
})

describe('reviewBackUsage', () => {
  it('puts the lemma, form, and spoken contraction on the review back', () => {
    const chau = [
      token({ surface: 'なっ', lemma: 'なる', conjugatedForm: '連用タ接続' }),
      token({ surface: 'ちゃう', lemma: 'ちゃう', conjugatedForm: '基本形' }),
    ]
    const line = reviewBackUsage(chau, 'なる', 'なっちゃう')
    expect(line).toContain('なる')
    expect(line).toContain('ちゃう')
    const teiru = [
      token({ surface: '降っ', lemma: '降る', conjugatedForm: '連用タ接続' }),
      token({ surface: 'て', lemma: 'て', pos: '助詞', posDetail: '接続助詞', conjugatedType: '*', conjugatedForm: '*' }),
      token({ surface: 'いる', lemma: 'いる', conjugatedForm: '基本形' }),
    ]
    expect(reviewBackUsage(teiru, '降る')).toContain('ている')
    expect(reviewBackUsage(teiru, '窓')).toBeNull()
    expect(reviewBackUsage([], '降る')).toBeNull()
  })
})

describe('inflectedWriting', () => {
  it('joins 戻っ and た, and stops before よ', () => {
    const tokens = [
      token({ surface: '戻っ', lemma: '戻る', conjugatedForm: '連用タ接続' }),
      token({ surface: 'た', lemma: 'た', pos: '助動詞', conjugatedType: '特殊・タ', conjugatedForm: '基本形' }),
      token({ surface: 'よ', lemma: 'よ', pos: '助詞', posDetail: '終助詞', conjugatedType: '*', conjugatedForm: '*' }),
    ]
    expect(inflectedWriting(tokens, 0)).toBe('戻った')
    expect(inflectedWriting(tokens, 2)).toBeNull()
  })
})

describe('lookupToken', () => {
  it('falls from an inflected surface back to the dictionary entry', () => {
    const hit = lookupToken({
      surface: '戻った',
      lemma: '戻る',
      reading: 'もどった',
      pos: '動詞',
      posDetail: '自立',
    })
    expect(hit?.lemma).toBe('戻る')
    expect(hit?.reading).toBe('もどる')
    expect(hit?.meanings[0]).toContain('回到')
    expect(lookupToken({ surface: '告白', lemma: '告白', reading: 'こくはく', pos: '名詞', posDetail: 'サ変接続' })?.meanings[0]).toContain('表白')
    expect(lookupToken({ surface: 'ドキドキ', lemma: 'ドキドキ', reading: 'どきどき', pos: '副詞' })?.meanings[0]).toContain('心跳')
  })

  it('adds galgame glosses without colliding with a core entry', () => {
    const core = LEXICON.filter((entry) => !GALGAME.includes(entry))
    const seen = new Set<string>()
    for (const entry of GALGAME) {
      const key = `${entry.lemma}\u0000${entry.reading}`
      expect(seen.has(key)).toBe(false)
      seen.add(key)
      expect(core.some((item) => item.lemma === entry.lemma && item.reading === entry.reading)).toBe(false)
    }
    expect(LEXICON.length).toBeGreaterThan(450)
  })
})

describe('colloquial patterns', () => {
  const verb = (surface: string, lemma = surface) =>
    token({ surface, lemma, conjugatedForm: surface === lemma ? '基本形' : '連用タ接続' })
  const piece = (surface: string, lemma = surface, pos: AnalyzedToken['pos'] = '助詞') =>
    token({ surface, lemma, pos, conjugatedType: '*', conjugatedForm: '*' })

  it('names the spoken contractions and the common chains', () => {
    const nakya = [verb('買っ', '買う'), piece('なきゃ', 'ない', '助動詞')]
    expect(usageNote(nakya, 1)).toContain('なきゃ')
    const toku = [verb('買っ', '買う'), piece('とく', 'とく', '動詞')]
    expect(usageNote(toku, 0)).toContain('ておく')
    expect(usageNote([token({ surface: '解く', lemma: '解く' })], 0)).toBeNull()
    const kamo = [verb('降る'), piece('かも', 'かも')]
    expect(usageNote(kamo, 1)).toContain('かも')
    const mitai = [piece('雨', '雨', '名詞'), piece('みたい', 'みたい', '助動詞')]
    expect(usageNote(mitai, 1)).toContain('好像')
    expect(usageNote([piece('学生', '学生', '名詞'), piece('らしい', 'らしい', '助動詞')], 1)).toContain('らしい')
    expect(usageNote([verb('来る'), piece('はず', 'はず', '名詞')], 1)).toContain('はず')
    expect(usageNote([piece('わけ', 'わけ', '名詞'), piece('ない', 'ない', '助動詞')], 0)).toContain('并不是')
    expect(usageNote([piece('遊び', '遊び', '名詞'), piece('ばっか', 'ばかり', '助詞')], 1)).toContain('ばかり')
    expect(usageNote([piece('静か', '静か', '形容動詞'), piece('すぎ', 'すぎる', '動詞')], 1)).toContain('すぎる')
    expect(usageNote([verb('歩き', '歩く'), piece('ながら')], 1)).toContain('一边')
    expect(usageNote([piece('残念', '残念', '名詞'), piece('ながら')], 1)).toContain('虽然')
    const te = piece('て', 'て')
    expect(usageNote([verb('書い', '書く'), te, verb('くれる')], 0)).toContain('てくれる')
    expect(usageNote([verb('読ん', '読む'), te, verb('あげる')], 2)).toContain('てあげる')
    expect(usageNote([verb('直し', '直す'), te, verb('もらう')], 1)).toContain('てもらう')
    expect(usageNote([verb('降っ', '降る'), te, verb('くる')], 2)).toContain('てくる')
    expect(usageNote([verb('歩い', '歩く'), te, verb('いく')], 0)).toContain('ていく')
  })
})

describe('cards from inflected words', () => {
  it('uses the dictionary headword and keeps the original sentence', () => {
    const tokens = [
      token({ surface: '戻っ', lemma: '戻る', reading: 'もどっ', conjugatedForm: '連用タ接続' }),
      token({ surface: 'た', lemma: 'た', pos: '助動詞', reading: 'た', conjugatedType: '特殊・タ', conjugatedForm: '基本形' }),
    ]
    const sentence = '先生は、もう職員室に戻ったよ。'
    const card = draftWordCard({ tokens, index: 0, sentence, deckId: 'shiori' })
    expect(card.lemma).toBe('戻る')
    expect(card.reading).toBe('もどる')
    expect(card.surface).toBe('戻った')
    expect(card.sentence).toBe(sentence)
    expect(card.meaning).toContain('回到')
    const fields = prefillNewWord({
      tokenReading: 'もどっ',
      lexiconReading: 'もどる',
      dictionaryReading: 'もどる',
      lexiconMeanings: ['回到'],
      localExplanation: '讲解',
    })
    expect(fields.reading).toBe('もどる')
  })
})

describe('kuromoji morphology', () => {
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

  function at(text: string, surface: string) {
    const tokens = analyzeLine(tokenize, text)
    const index = tokens.findIndex((item) => item.surface === surface)
    if (index < 0) throw new Error(`missing ${surface} in ${text}`)
    const token = tokens[index]
    if (!token) throw new Error(surface)
    const entry = lookupToken(token)
    return { tokens, index, morph: morphologyFor(tokens, index, entry?.lemma === token.lemma ? entry.reading : '') }
  }

  it('reads the sample inflections in plain Chinese', () => {
    const modoru = at('先生は、もう職員室に戻ったよ。', '戻っ')
    expect(modoru.morph.lemma).toBe('戻る')
    expect(modoru.morph.lemmaReading).toBe('もどる')
    expect(modoru.morph.conjugation).toBe('五段动词 · 过去/完了')

    const furu = at('雨が降っている。', '降っ')
    expect(furu.morph.conjugation).toBe('五段动词 · て形')
    expect(furu.morph.usage).toContain('ている')

    const naru = at('すぐ灰色になっちゃうんだよね。', 'なっ')
    expect(naru.morph.conjugation).toBe('五段动词 · て形')
    expect(naru.morph.usage).toContain('ちゃう')

    const kowagaru = at('怖がらないで。', '怖がら')
    expect(kowagaru.morph.conjugation).toBe('五段动词 · 否定')
    expect(kowagaru.morph.usage).toContain('ないで')

    const mazeru = at('どうしても混ぜられなくて。', '混ぜ')
    expect(mazeru.morph.lemma).toBe('混ぜる')
    expect(mazeru.morph.conjugation).toBe('一段动词 · 否定/可能')

    const tatamu = at('濡れた傘を畳んでいる。', '畳ん')
    expect(tatamu.morph.usage).toContain('ている')
    expect(inflectedWriting(tatamu.tokens, tatamu.index)).toBe('畳んでいる')
  })
})

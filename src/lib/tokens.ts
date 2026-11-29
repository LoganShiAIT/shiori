import { lookupLex } from './dictionary.ts'
import { alignFurigana, toHiraganaReading, type Segment } from './furigana.ts'

export type RawToken = {
  surface_form: string
  basic_form?: string
  reading?: string
  pos: string
  pos_detail_1?: string
  conjugated_type?: string
  conjugated_form?: string
}

export type AnalyzedToken = {
  surface: string
  lemma: string
  reading: string
  pos: string
  posDetail: string
  conjugatedType: string
  conjugatedForm: string
  segments: Segment[]
  clickable: boolean
}

const POS_CN: Record<string, string> = {
  名詞: '名词',
  動詞: '动词',
  形容詞: '形容词',
  形容動詞: '形容动词',
  助詞: '助词',
  助動詞: '助动词',
  副詞: '副词',
  接続詞: '连词',
  感動詞: '感叹词',
  連体詞: '连体词',
  接頭詞: '接头词',
  接尾辞: '接尾词',
  記号: '符号',
  フィラー: '填充词',
}

export function posLabel(pos: string, detail = ''): string {
  if (pos === '名詞' && detail === '代名詞') return '代词'
  if (pos === '名詞' && detail === '固有名詞') return '专有名词'
  if (pos === '名詞' && detail === '数') return '数词'
  if (pos === '動詞' && detail === '非自立') return '补助动词'
  if (pos === '動詞' && detail === '接尾') return '接尾动词'
  if (pos === '形容詞' && detail === '非自立') return '补助形容词'
  return POS_CN[pos] ?? '词'
}

export function analyzeToken(raw: RawToken): AnalyzedToken {
  const surface = raw.surface_form
  const lemma = !raw.basic_form || raw.basic_form === '*' ? surface : raw.basic_form
  const reading = toHiraganaReading(raw.reading)
  const clickable = raw.pos !== '記号' && surface.trim().length > 0
  return {
    surface,
    lemma,
    reading,
    pos: raw.pos,
    posDetail: raw.pos_detail_1 ?? '',
    conjugatedType: raw.conjugated_type ?? '',
    conjugatedForm: raw.conjugated_form ?? '',
    segments: alignFurigana(surface, reading),
    clickable,
  }
}

/** Dictionary form: trust the lexicon when the tokenizer picked another reading. */
function withLexiconReading(token: AnalyzedToken): AnalyzedToken {
  if (token.surface !== token.lemma) return token
  const entry = lookupLex(token.lemma, token.reading, token.pos, token.posDetail)
  if (!entry || entry.lemma !== token.lemma || !entry.reading || entry.reading === token.reading) return token
  return { ...token, reading: entry.reading, segments: alignFurigana(token.surface, entry.reading) }
}

export function refineTokens(tokens: AnalyzedToken[]): AnalyzedToken[] {
  return tokens.map((token, index) => {
    const prev = tokens[index - 1]
    const prev2 = tokens[index - 2]
    const isMitai =
      token.surface === 'みたい' &&
      token.lemma === 'みたい' &&
      prev?.surface === 'て' &&
      (prev2?.pos === '動詞' || prev2?.pos === '形容詞')
    const next = isMitai
      ? {
          ...token,
          lemma: 'みる',
          pos: '助動詞',
          posDetail: 'てみたい',
          conjugatedType: '一段',
          conjugatedForm: '基本形',
        }
      : token
    return withLexiconReading(next)
  })
}

export function analyzeLine(tokenize: (text: string) => RawToken[], text: string): AnalyzedToken[] {
  return refineTokens(tokenize(text).map(analyzeToken))
}

export function sentenceReading(tokens: AnalyzedToken[]): string {
  return tokens
    .map((token) => {
      if (token.pos === '記号') return token.surface.trim() ? token.surface : ''
      return token.reading || token.surface
    })
    .join('')
}

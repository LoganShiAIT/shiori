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

const MINUTE_COUNTER: Record<string, string> = {
  一: 'いっぷん',
  二: 'にふん',
  三: 'さんぷん',
  四: 'よんぷん',
  五: 'ごふん',
  六: 'ろっぷん',
  七: 'ななふん',
  八: 'はっぷん',
  九: 'きゅうふん',
  十: 'じゅっぷん',
}

const MONTH_COUNTER: Record<string, string> = {
  一: 'いっかげつ',
  二: 'にかげつ',
  三: 'さんかげつ',
  四: 'よんかげつ',
  五: 'ごかげつ',
  六: 'ろっかげつ',
  七: 'ななかげつ',
  八: 'はっかげつ',
  九: 'きゅうかげつ',
  十: 'じゅっかげつ',
}

/** 一+ヶ月 is one month, いっかげつ. ヶ月 alone stays かげつ. */
function isMonthCount(token: AnalyzedToken, next: AnalyzedToken | undefined): boolean {
  if (!next || next.surface !== 'ヶ月' || token.posDetail !== '数') return false
  return Boolean(MONTH_COUNTER[token.surface])
}

function monthToken(token: AnalyzedToken): AnalyzedToken {
  const surface = `${token.surface}ヶ月`
  const reading = MONTH_COUNTER[token.surface] ?? 'かげつ'
  return {
    ...token,
    surface,
    lemma: surface,
    reading,
    pos: '名詞',
    posDetail: '一般',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: alignFurigana(surface, reading),
    clickable: true,
  }
}

/** 十+分 after あと is ten minutes. A single 十分 meaning 足够 stays じゅうぶん. */
function isMinuteCount(token: AnalyzedToken, next: AnalyzedToken | undefined): boolean {
  if (!next || next.surface !== '分' || token.posDetail !== '数') return false
  if (next.posDetail !== '接尾' && next.reading !== 'ふん' && next.reading !== 'ぷん') return false
  return Boolean(MINUTE_COUNTER[token.surface])
}

function minuteToken(token: AnalyzedToken): AnalyzedToken {
  const surface = `${token.surface}分`
  const reading = MINUTE_COUNTER[token.surface] ?? 'ふん'
  return {
    ...token,
    surface,
    lemma: surface,
    reading,
    pos: '名詞',
    posDetail: '接尾',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: alignFurigana(surface, reading),
    clickable: true,
  }
}

/** 背表紙 is せびょうし. 表紙 alone stays ひょうし. */
function isBookSpine(token: AnalyzedToken, next: AnalyzedToken | undefined): boolean {
  return token.surface === '背' && next?.surface === '表紙'
}

function bookSpine(token: AnalyzedToken): AnalyzedToken {
  const entry = lookupLex('背表紙', 'せびょうし', '名詞', '一般')
  const reading = entry?.reading || 'せびょうし'
  return {
    ...token,
    surface: '背表紙',
    lemma: '背表紙',
    reading,
    pos: '名詞',
    posDetail: '一般',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: alignFurigana('背表紙', reading),
    clickable: true,
  }
}

/** 二人は counts people (ふたり). 二人前 stays ににん, and 二階 stays にかい. */
function isPeoplePair(token: AnalyzedToken, next: AnalyzedToken | undefined, after: AnalyzedToken | undefined): boolean {
  if (token.surface !== '二' || next?.surface !== '人') return false
  if (!after) return true
  return after.pos === '助詞' || after.pos === '記号' || after.pos === '助動詞'
}

function peoplePair(token: AnalyzedToken): AnalyzedToken {
  const entry = lookupLex('二人', 'ふたり', '名詞', '一般')
  const reading = entry?.reading || 'ふたり'
  return {
    ...token,
    surface: '二人',
    lemma: '二人',
    reading,
    pos: '名詞',
    posDetail: '一般',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: alignFurigana('二人', reading),
    clickable: true,
  }
}

export function refineTokens(tokens: AnalyzedToken[]): AnalyzedToken[] {
  const out: AnalyzedToken[] = []
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]
    if (!token) continue
    const next = tokens[index + 1]
    if (isBookSpine(token, next)) {
      out.push(withLexiconReading(bookSpine(token)))
      index += 1
      continue
    }
    if (isPeoplePair(token, next, tokens[index + 2])) {
      out.push(withLexiconReading(peoplePair(token)))
      index += 1
      continue
    }
    if (isMonthCount(token, next)) {
      out.push(withLexiconReading(monthToken(token)))
      index += 1
      continue
    }
    if (isMinuteCount(token, next)) {
      out.push(withLexiconReading(minuteToken(token)))
      index += 1
      continue
    }
    const prev = tokens[index - 1]
    const prev2 = tokens[index - 2]
    const isMitai =
      token.surface === 'みたい' &&
      token.lemma === 'みたい' &&
      prev?.surface === 'て' &&
      (prev2?.pos === '動詞' || prev2?.pos === '形容詞')
    const adjusted = isMitai
      ? {
          ...token,
          lemma: 'みる',
          pos: '助動詞',
          posDetail: 'てみたい',
          conjugatedType: '一段',
          conjugatedForm: '基本形',
        }
      : token
    out.push(withLexiconReading(adjusted))
  }
  return out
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

import { draftWordCard, withFirstExample, withNewWordFields, type CardDraft } from './cards.ts'
import { lookupLex } from './dictionary.ts'
import { knownLemma, withKnown } from './known.ts'
import { preferredGloss, type UserDictEntry } from './userDict.ts'

const SKIP_POS = new Set(['助詞', '助動詞', '記号', 'フィラー', '接頭詞', '接尾辞'])
const SKIP_DETAIL = new Set(['非自立', '接尾'])

export type VocabScope = 'new' | 'all'

export type VocabToken = {
  surface: string
  lemma: string
  reading: string
  pos: string
  posDetail?: string
  clickable?: boolean
}

export type VocabRow = {
  lemma: string
  reading: string
  meaning: string
  count: number
  line: number
  token: number
  inDeck: boolean
  known: boolean
}

export const VOCAB_BACK = '回正文'
export const VOCAB_EMPTY = '这篇里没有要记的词。'
export const VOCAB_KNOWN = '这篇的生词都标过了。'
export const VOCAB_MISS = '没有找到。'

type VocabLine = { tokens: readonly VocabToken[] }

type VocabStatus = {
  deckId: string
  cards?: readonly { deckId: string; kind: string; lemma: string }[]
  known?: ReadonlySet<string>
  userDictionary?: readonly UserDictEntry[]
}

function isKanaChar(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0
  return (code >= 0x3040 && code <= 0x30ff) || ch === 'ー'
}

/** One kana character is noise, not a headword. */
export function isSingleKana(value: string): boolean {
  const chars = [...value.normalize('NFC').trim()]
  return chars.length === 1 && isKanaChar(chars[0]!)
}

export function isVocabToken(token: VocabToken): boolean {
  if (token.clickable === false) return false
  if (SKIP_POS.has(token.pos)) return false
  if (token.posDetail && SKIP_DETAIL.has(token.posDetail)) return false
  const lemma = knownLemma(token.lemma || token.surface)
  if (!lemma || lemma === '*') return false
  if (isSingleKana(token.surface) || isSingleKana(lemma)) return false
  return true
}

export function vocabViewLabel(open: boolean, unknown: number): string {
  return open ? VOCAB_BACK : `生词表（${unknown}）`
}

export function vocabAddLabel(inDeck: boolean): '加卡' | '已在牌组' {
  return inDeck ? '已在牌组' : '加卡'
}

export function unknownCount(rows: readonly VocabRow[]): number {
  return rows.filter((row) => !row.known).length
}

export function vocabKnownNext(lemmas: readonly string[], lemma: string, known: boolean): string[] {
  return withKnown(lemmas, lemma, known)
}

export function vocabJumpTarget(row: Pick<VocabRow, 'line' | 'token'>): { line: number; token: number } {
  return { line: row.line, token: row.token }
}

export function vocabStatusLabel(row: Pick<VocabRow, 'known' | 'inDeck'>): '已熟' | '已在牌组' | '生词' {
  if (row.known) return '已熟'
  if (row.inDeck) return '已在牌组'
  return '生词'
}

function tsvCell(value: string): string {
  return value.replace(/[\t\r\n]+/g, ' ').trim()
}

/** The rows currently on screen, as UTF-8 TSV. */
export function vocabTsv(rows: readonly VocabRow[]): string {
  const header = ['词头', '读音', '释义', '本稿次数', '状态'].join('\t')
  const body = rows.map((row) =>
    [tsvCell(row.lemma), tsvCell(row.reading), tsvCell(row.meaning), String(row.count), vocabStatusLabel(row)].join('\t'),
  )
  return `${[header, ...body].join('\n')}\n`
}

function deckHas(cards: readonly { deckId: string; kind: string; lemma: string }[], deckId: string, lemma: string): boolean {
  const key = knownLemma(lemma)
  return cards.some((card) => card.deckId === deckId && card.kind === 'word' && knownLemma(card.lemma) === key)
}

/** Content words in this manuscript, merged on the dictionary form. */
export function indexVocabulary(lines: readonly VocabLine[], status: VocabStatus = { deckId: '' }): VocabRow[] {
  const cards = status.cards ?? []
  const known = status.known ?? new Set<string>()
  const dictionary = status.userDictionary ?? []
  const rows = new Map<string, VocabRow>()
  lines.forEach((line, lineIndex) => {
    line.tokens.forEach((token, tokenIndex) => {
      if (!isVocabToken(token)) return
      const lemma = knownLemma(token.lemma || token.surface)
      const existing = rows.get(lemma)
      if (existing) {
        existing.count += 1
        return
      }
      const entry = lookupLex(lemma, token.reading, token.pos, token.posDetail ?? '')
      const preferred = preferredGloss({ surface: lemma, lemma, reading: token.reading }, entry, dictionary)
      rows.set(lemma, {
        lemma,
        reading: preferred.reading,
        meaning: preferred.meanings?.[0]?.trim() ?? '',
        count: 1,
        line: lineIndex,
        token: tokenIndex,
        inDeck: deckHas(cards, status.deckId, lemma),
        known: known.has(lemma),
      })
    })
  })
  return [...rows.values()].sort((a, b) => b.count - a.count || a.line - b.line || a.token - b.token)
}

export function listedVocab(rows: readonly VocabRow[], scope: VocabScope, query: string): VocabRow[] {
  const needle = query.trim().toLocaleLowerCase()
  return rows.filter((row) => {
    if (scope === 'new' && row.known) return false
    if (!needle) return true
    return [row.lemma, row.reading, row.meaning].some((part) => part.toLocaleLowerCase().includes(needle))
  })
}

export function vocabEmptyLabel(rows: readonly VocabRow[], visible: readonly VocabRow[], scope: VocabScope, query: string): string | null {
  if (visible.length > 0) return null
  if (query.trim()) return VOCAB_MISS
  if (rows.length === 0) return VOCAB_EMPTY
  if (scope === 'new' && unknownCount(rows) === 0) return VOCAB_KNOWN
  return VOCAB_MISS
}

/** The first occurrence becomes the example. A word already in this deck is left alone. */
export function vocabCardDraft(input: {
  row: VocabRow
  tokens: Parameters<typeof draftWordCard>[0]['tokens']
  sentence: string
  speaker?: string
  scriptTitle?: string
  scriptId?: string
  deckId: string
}): CardDraft | null {
  if (input.row.inDeck) return null
  if (!input.tokens[input.row.token]) return null
  const base = draftWordCard({
    tokens: input.tokens,
    index: input.row.token,
    sentence: input.sentence,
    speaker: input.speaker,
    scriptTitle: input.scriptTitle,
    scriptId: input.scriptId,
    lineIndex: input.row.line,
    deckId: input.deckId,
  })
  return withFirstExample(
    withNewWordFields(base, {
      reading: input.row.reading,
      meaning: input.row.meaning,
      note: '',
    }),
  )
}

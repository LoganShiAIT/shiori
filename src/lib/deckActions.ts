import { draftWordCard, type CardDraft, type KnowledgeCard } from './cards.ts'
import { formatInterval, isDue } from './interval.ts'
import type { GradeName } from './schedule.ts'
import type { AnalyzedToken } from './tokens.ts'

const SKIP_POS = new Set(['助詞', '助動詞', '記号', 'フィラー', '接頭詞'])

export function isContentWord(token: AnalyzedToken): boolean {
  return token.clickable && !SKIP_POS.has(token.pos)
}

export function savedLemmas(cards: KnowledgeCard[], deckId: string): Set<string> {
  return new Set(cards.filter((card) => card.deckId === deckId && card.kind === 'word').map((card) => card.lemma))
}

export function isMarkedInDeck(saved: ReadonlySet<string>, lemma: string): boolean {
  return saved.has(lemma)
}

export function glossPrimaryLabel(inDeck: boolean): '已加入' | '加入卡片' {
  return inDeck ? '已加入' : '加入卡片'
}

export function dueHint(dueIso: string, now: Date): string {
  if (isDue(dueIso, now)) return '今日到期'
  return `${formatInterval(now, new Date(dueIso))}后到期`
}

export function dueTodayLabel(count: number): string {
  return `今日 ${count} 张到期`
}

export function matchesDeckQuery(card: { lemma: string; reading: string; meaning: string }, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return true
  return [card.lemma, card.reading, card.meaning].some((part) => part.toLocaleLowerCase().includes(needle))
}

export function deckWord(cards: KnowledgeCard[], deckId: string, lemma: string): KnowledgeCard | undefined {
  return cards.find((card) => card.deckId === deckId && card.kind === 'word' && card.lemma === lemma)
}

export type ScriptRef = {
  id: string
  title: string
  lines: { text: string }[]
}

export type ReaderJump = {
  scriptId: string
  lineIndex: number
  lemma: string
}

export function readerJumpFor(
  card: Pick<KnowledgeCard, 'scriptId' | 'scriptTitle' | 'sentence' | 'lemma' | 'surface' | 'lineIndex'>,
  scripts: ScriptRef[],
): ReaderJump | null {
  const script =
    scripts.find((item) => item.id === card.scriptId) ?? scripts.find((item) => item.title === card.scriptTitle)
  if (!script) return null
  const needle = card.surface || card.lemma
  const indexed = card.lineIndex
  const indexedLine = indexed === undefined ? undefined : script.lines[indexed]
  const indexedHits =
    indexedLine !== undefined && (indexedLine.text === card.sentence || indexedLine.text.includes(needle))
  const lineIndex = indexedHits
    ? indexed!
    : script.lines.findIndex((line) => line.text === card.sentence || line.text.includes(card.sentence))
  const resolved = lineIndex >= 0 ? lineIndex : script.lines.findIndex((line) => line.text.includes(needle))
  if (resolved < 0) return null
  return { scriptId: script.id, lineIndex: resolved, lemma: card.lemma }
}

export function readerHref(jump: ReaderJump): string {
  const query = new URLSearchParams({
    script: jump.scriptId,
    line: String(jump.lineIndex),
    lemma: jump.lemma,
  })
  return `/?${query.toString()}`
}

export type BatchLine = {
  tokens: AnalyzedToken[]
  sentence: string
  speaker?: string
  scriptTitle?: string
  scriptId?: string
  lineIndex?: number
}

export function planBatch(lines: BatchLine[], cards: KnowledgeCard[], deckId: string): CardDraft[] {
  const seen = savedLemmas(cards, deckId)
  const drafts: CardDraft[] = []
  for (const line of lines) {
    line.tokens.forEach((token, index) => {
      if (!isContentWord(token) || seen.has(token.lemma)) return
      seen.add(token.lemma)
      drafts.push(
        draftWordCard({
          tokens: line.tokens,
          index,
          sentence: line.sentence,
          speaker: line.speaker,
          scriptTitle: line.scriptTitle,
          scriptId: line.scriptId,
          lineIndex: line.lineIndex,
          deckId,
        }),
      )
    })
  }
  return drafts
}

export type UndoEntry = {
  before: KnowledgeCard
  grade: GradeName
}

export function applyUndo(cards: KnowledgeCard[], entry: UndoEntry): KnowledgeCard[] {
  return cards.map((card) => (card.id === entry.before.id ? entry.before : card))
}

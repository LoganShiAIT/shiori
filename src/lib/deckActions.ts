import { draftWordCard, type CardDraft, type KnowledgeCard } from './cards.ts'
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

export type BatchLine = {
  tokens: AnalyzedToken[]
  sentence: string
  speaker?: string
  scriptTitle?: string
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

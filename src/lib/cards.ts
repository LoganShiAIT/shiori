import { summarizeContent, lookupLex } from './dictionary.ts'
import { explainLocally, glossLine } from './explain.ts'
import { emptyFsrs, gradeFsrs, type GradeName, type StoredFsrs } from './schedule.ts'
import { DEFAULT_STUDY_MODE, type StudyMode } from './study.ts'
import { sentenceReading, type AnalyzedToken } from './tokens.ts'

export type CardKind = 'word' | 'sentence'

export type KnowledgeCard = {
  id: string
  deckId: string
  kind: CardKind
  lemma: string
  reading: string
  /** 句中的表面形。旧卡片可能没有。 */
  surface?: string
  meaning: string
  sentence: string
  sentenceReading: string
  speaker: string
  scriptTitle: string
  scriptId?: string
  lineIndex?: number
  explanation: string
  mode: StudyMode
  createdAt: string
  fsrs: StoredFsrs
}

export type CardDraft = Omit<KnowledgeCard, 'id' | 'createdAt' | 'fsrs' | 'mode'>

export type CardIdentity = Pick<KnowledgeCard, 'deckId' | 'kind' | 'lemma' | 'sentence'>

export function isSameCard(a: CardIdentity, b: CardIdentity): boolean {
  return a.deckId === b.deckId && a.kind === b.kind && a.lemma === b.lemma && a.sentence === b.sentence
}

export function createKnowledgeCard(draft: CardDraft, now: Date, id: string = crypto.randomUUID()): KnowledgeCard {
  return {
    ...draft,
    id,
    mode: DEFAULT_STUDY_MODE,
    createdAt: now.toISOString(),
    fsrs: emptyFsrs(now),
  }
}

export function withStudyMode(card: KnowledgeCard, mode: StudyMode): KnowledgeCard {
  if (card.mode === mode) return card
  return { ...card, mode }
}

export function applyGrade(card: KnowledgeCard, grade: GradeName, now: Date): KnowledgeCard {
  return { ...card, fsrs: gradeFsrs(card.fsrs, grade, now) }
}

export function draftWordCard(input: {
  tokens: AnalyzedToken[]
  index: number
  sentence: string
  speaker?: string
  scriptTitle?: string
  scriptId?: string
  lineIndex?: number
  deckId: string
}): CardDraft {
  const token = input.tokens[input.index]
  if (!token) {
    throw new Error('没有选中的词')
  }
  const entry = lookupLex(token.lemma, token.reading, token.pos, token.posDetail)
  return {
    deckId: input.deckId,
    kind: 'word',
    lemma: token.lemma,
    reading: entry?.reading || token.reading || token.surface,
    surface: token.surface,
    meaning: glossLine(token, entry?.meanings),
    sentence: input.sentence,
    sentenceReading: sentenceReading(input.tokens),
    speaker: input.speaker ?? '',
    scriptTitle: input.scriptTitle ?? '',
    scriptId: input.scriptId,
    lineIndex: input.lineIndex,
    explanation: explainLocally(input.tokens, input.index),
  }
}

export function draftSentenceCard(input: {
  tokens: AnalyzedToken[]
  sentence: string
  speaker?: string
  scriptTitle?: string
  scriptId?: string
  lineIndex?: number
  deckId: string
}): CardDraft {
  const reading = sentenceReading(input.tokens)
  const gloss = summarizeContent(input.tokens)
  return {
    deckId: input.deckId,
    kind: 'sentence',
    lemma: input.sentence,
    reading,
    meaning: gloss || '这句里的词，本地词表还没有逐条义项。',
    sentence: input.sentence,
    sentenceReading: reading,
    speaker: input.speaker ?? '',
    scriptTitle: input.scriptTitle ?? '',
    scriptId: input.scriptId,
    lineIndex: input.lineIndex,
    explanation: '整句卡片。正面先不给读音，翻开后再看假名和词义摘录。',
  }
}

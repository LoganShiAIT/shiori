import { summarizeContent, lookupToken } from './dictionary.ts'
import { inflectedWriting } from './morphology.ts'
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
  /** 学习者自己写的短注。空则不显示。 */
  note?: string
  /** 搁置后不进入到期，也不进入「复习这一叠」。 */
  suspended?: boolean
  /** 这张词卡收过的例句。最近一句写在 sentence 上，供认读和语境使用。 */
  examples?: CardExample[]
  mode: StudyMode
  createdAt: string
  fsrs: StoredFsrs
}

export type CardEdits = {
  reading: string
  meaning: string
  note: string
}

export type CardExample = {
  sentence: string
  sentenceReading: string
  speaker: string
  scriptId?: string
  scriptTitle?: string
  lineIndex?: number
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

export function cardEditDraft(card: Pick<KnowledgeCard, 'reading' | 'meaning' | 'note'>): CardEdits {
  return { reading: card.reading, meaning: card.meaning, note: card.note ?? '' }
}

export function applyCardEdits(card: KnowledgeCard, edits: CardEdits): KnowledgeCard {
  const reading = edits.reading.trim()
  const meaning = edits.meaning.trim()
  const note = edits.note.trim()
  return {
    ...card,
    reading: reading || card.reading,
    meaning: meaning || card.meaning,
    note: note || undefined,
    fsrs: card.fsrs,
  }
}

/** The written inflection, when the headword is the dictionary form. */
export function cardSurfaceLabel(card: { surface?: string; lemma: string }): string | null {
  const surface = card.surface?.trim()
  if (!surface || surface === card.lemma) return null
  return `句中「${surface}」`
}

export function reviewBackNote(card: { note?: string }, revealed: boolean): string | null {
  if (!revealed) return null
  const note = card.note?.trim() ?? ''
  return note || null
}

/** Fields shown before 加入卡片. An inflected word prefers the dictionary reading over the conjugated one. */
export function prefillNewWord(input: {
  tokenReading: string
  lexiconReading?: string
  lexiconMeanings?: string[]
  localExplanation: string
  dictionaryReading?: string
}): CardEdits {
  const reading = input.dictionaryReading?.trim() || input.tokenReading.trim() || input.lexiconReading?.trim() || ''
  const meaning =
    input.lexiconMeanings && input.lexiconMeanings.length > 0
      ? input.lexiconMeanings.join('；')
      : input.localExplanation.trim()
  return { reading, meaning, note: '' }
}

export function withNewWordFields(draft: CardDraft, fields: CardEdits): CardDraft {
  const note = fields.note.trim()
  return {
    ...draft,
    reading: fields.reading.trim() || draft.reading,
    meaning: fields.meaning.trim() || draft.meaning,
    note: note || undefined,
  }
}

export function listedExamples(
  card: Pick<KnowledgeCard, 'examples' | 'sentence' | 'sentenceReading' | 'speaker'>,
): CardExample[] {
  if (card.examples && card.examples.length > 0) return card.examples
  if (!card.sentence) return []
  return [{ sentence: card.sentence, sentenceReading: card.sentenceReading, speaker: card.speaker }]
}

export function reviewSentence(card: Pick<KnowledgeCard, 'examples' | 'sentence' | 'sentenceReading' | 'speaker'>): string {
  const examples = listedExamples(card)
  if (examples.some((item) => item.sentence === card.sentence)) return card.sentence
  return examples[examples.length - 1]?.sentence ?? card.sentence
}

export function exampleCountLabel(count: number): string {
  return `${count} 条例句`
}

export function nextExampleIndex(
  card: Pick<KnowledgeCard, 'examples' | 'sentence' | 'sentenceReading' | 'speaker'>,
): number {
  const examples = listedExamples(card)
  if (examples.length < 2) return -1
  const index = examples.findIndex((item) => item.sentence === card.sentence)
  return (Math.max(index, 0) + 1) % examples.length
}

export function selectExample(card: KnowledgeCard, index: number): KnowledgeCard {
  const examples = listedExamples(card)
  const chosen = examples[index]
  if (!chosen || chosen.sentence === card.sentence) return card
  return {
    ...card,
    examples,
    sentence: chosen.sentence,
    sentenceReading: chosen.sentenceReading,
    speaker: chosen.speaker,
    scriptId: chosen.scriptId ?? card.scriptId,
    scriptTitle: chosen.scriptTitle || card.scriptTitle,
    lineIndex: chosen.lineIndex ?? card.lineIndex,
    fsrs: card.fsrs,
  }
}

/** Quiet confirm. The card leaves this deck, and its review progress leaves with it. */
export function cardRemovePrompt(lemma: string): string {
  const name = lemma.trim()
  const which = name ? `「${name}」` : '这张卡'
  return `这会从这一叠移出${which}。复习进度也一起走。`
}

/** Null when this is the last sentence: the card stays, and that sentence stays with it. */
export function exampleRemovePrompt(count: number): string | null {
  if (count <= 1) return null
  return '这会移出这一句。'
}

export function removeExample(card: KnowledgeCard, index: number): KnowledgeCard {
  const examples = listedExamples(card)
  if (examples.length <= 1 || index < 0 || index >= examples.length) return card
  const next = examples.filter((_, item) => item !== index)
  const chosen = next[Math.min(index, next.length - 1)]!
  return {
    ...card,
    examples: next,
    sentence: chosen.sentence,
    sentenceReading: chosen.sentenceReading,
    speaker: chosen.speaker,
    scriptId: chosen.scriptId ?? card.scriptId,
    scriptTitle: chosen.scriptTitle || card.scriptTitle,
    lineIndex: chosen.lineIndex ?? card.lineIndex,
    fsrs: card.fsrs,
  }
}

export function exampleLabel(examples: { sentence: string }[], sentence: string): '收入此句' | '已收入此句' {
  return examples.some((item) => item.sentence === sentence) ? '已收入此句' : '收入此句'
}

export function withFirstExample(draft: CardDraft): CardDraft {
  if (draft.examples && draft.examples.length > 0) return draft
  if (!draft.sentence) return draft
  return {
    ...draft,
    examples: [
      {
        sentence: draft.sentence,
        sentenceReading: draft.sentenceReading,
        speaker: draft.speaker,
        scriptId: draft.scriptId,
        scriptTitle: draft.scriptTitle,
        lineIndex: draft.lineIndex,
      },
    ],
  }
}

export function appendExample(card: KnowledgeCard, example: CardExample): KnowledgeCard {
  const current = listedExamples(card)
  if (current.some((item) => item.sentence === example.sentence)) return card
  return {
    ...card,
    examples: [...current, example],
    sentence: example.sentence,
    sentenceReading: example.sentenceReading,
    speaker: example.speaker,
    fsrs: card.fsrs,
  }
}

/** A fresh schedule. The headword, gloss, sentences, and note stay. */
export function resetCardSchedule(card: KnowledgeCard, now: Date): KnowledgeCard {
  return { ...card, fsrs: emptyFsrs(now) }
}

export function suspendCard(card: KnowledgeCard): KnowledgeCard {
  if (card.suspended) return card
  return { ...card, suspended: true, fsrs: card.fsrs }
}

export function unsuspendCard(card: KnowledgeCard): KnowledgeCard {
  if (!card.suspended) return card
  return { ...card, suspended: false, fsrs: card.fsrs }
}

export function editKeyAction(key: string, field: string): 'save' | 'cancel' | 'newline' | 'none' {
  if (key === 'Escape') return 'cancel'
  if (key !== 'Enter') return 'none'
  return field === 'note' ? 'newline' : 'save'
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
  const entry = lookupToken(token)
  const writing = inflectedWriting(input.tokens, input.index)
  return {
    deckId: input.deckId,
    kind: 'word',
    lemma: token.lemma,
    reading: entry?.reading || token.reading || token.surface,
    surface: writing ?? token.surface,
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

import { draftWordCard, prefillNewWord, withFirstExample, withNewWordFields, type CardDraft, type KnowledgeCard } from './cards.ts'
import { explainLocally } from './explain.ts'
import { lookupLex } from './dictionary.ts'
import { formatInterval, isDue } from './interval.ts'
import { cardInSource, manuscriptTitle, scriptForCard } from './paste.ts'
import { soonestDue } from './study.ts'
import type { GradeName } from './schedule.ts'
import type { AnalyzedToken } from './tokens.ts'

const SKIP_POS = new Set(['助詞', '助動詞', '記号', 'フィラー', '接頭詞'])

export function isContentWord(token: AnalyzedToken): boolean {
  return token.clickable && !SKIP_POS.has(token.pos)
}

export type WordSpot = { line: number; token: number }

export function contentSpots(lines: { tokens: AnalyzedToken[] }[]): WordSpot[] {
  const spots: WordSpot[] = []
  lines.forEach((line, lineIndex) => {
    line.tokens.forEach((token, tokenIndex) => {
      if (isContentWord(token)) spots.push({ line: lineIndex, token: tokenIndex })
    })
  })
  return spots
}

export function moveSelection(spots: WordSpot[], current: WordSpot | null, direction: 1 | -1): WordSpot | null {
  if (spots.length === 0) return null
  if (!current) return direction > 0 ? spots[0]! : spots[spots.length - 1]!
  const index = spots.findIndex((spot) => spot.line === current.line && spot.token === current.token)
  if (index < 0) return spots[0]!
  const next = index + direction
  if (next < 0 || next >= spots.length) return spots[index]!
  return spots[next]!
}

export type ReaderKey =
  | 'prev'
  | 'next'
  | 'add'
  | 'known'
  | 'clear'
  | 'line-prev'
  | 'line-next'
  | 'speak-word'
  | 'speak-line'
  | 'bookmark'
  | 'translate'
  | 'focus'
  | 'none'

export function readerKeyAction(key: string, saved: boolean, shift = false): ReaderKey {
  if (key === 'f' || key === 'F') return 'focus'
  if (key === 'K') return 'known'
  if (key === 'ArrowLeft' || key === 'j') return 'prev'
  if (key === 'ArrowRight' || key === 'k') return 'next'
  if (key === 'ArrowUp') return 'line-prev'
  if (key === 'ArrowDown') return 'line-next'
  if (key === 'r' || key === 'R') return shift ? 'speak-line' : 'speak-word'
  if (key === 'b' || key === 'B') return 'bookmark'
  if (key === 't' || key === 'T') return 'translate'
  if (key === 'Enter') return saved ? 'none' : 'add'
  if (key === 'Escape') return 'clear'
  return 'none'
}

/** Esc clears a selected word before it leaves 专注. */
export function focusEscape(selected: boolean, focused: boolean): 'clear' | 'exit' | 'none' {
  if (selected) return 'clear'
  return focused ? 'exit' : 'none'
}

/** First token the reader can click. Null when the line is only punctuation. */
export function firstClickableToken(tokens: readonly { clickable: boolean }[]): number | null {
  const index = tokens.findIndex((token) => token.clickable)
  return index < 0 ? null : index
}

/** Step among the lines still on the page. The ends stay put. */
export function stepLine(visible: readonly number[], current: number | null, direction: 1 | -1): number | null {
  if (visible.length === 0) return null
  const at = current == null ? -1 : visible.indexOf(current)
  if (at < 0) return direction > 0 ? visible[0]! : visible[visible.length - 1]!
  const next = at + direction
  if (next < 0 || next >= visible.length) return visible[at]!
  return visible[next]!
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

/** Opens the existing due review across every deck. Null when nothing is due. */
export function dueReviewHref(count: number): string | null {
  return count > 0 ? '/review?deck=all' : null
}

export function reviewDeckChoices(decks: { id: string; name: string }[]): { id: string; name: string }[] {
  return [{ id: 'all', name: '全部牌组' }, ...decks]
}

export function reviewDeckLabel(deckId: string, decks: { id: string; name: string }[]): string {
  if (deckId === 'all') return '全部牌组'
  return decks.find((deck) => deck.id === deckId)?.name ?? '全部牌组'
}

export function sourceTitles<T extends { scriptId?: string; scriptTitle: string }>(
  cards: T[],
  titleOf: (card: T) => string,
): string[] {
  const titles: string[] = []
  for (const card of cards) {
    const title = titleOf(card)
    if (title && !titles.includes(title)) titles.push(title)
  }
  return titles
}

export function cardsForSource<T extends { scriptId?: string; scriptTitle: string }>(
  cards: T[],
  source: string | null,
  titleOf: (card: T) => string,
): T[] {
  if (!source) return cards
  return cards.filter((card) => titleOf(card) === source)
}

/** The deck row uses the meaning stored on the card, and the manuscript’s current title. */
export function deckRowFinding(
  card: { meaning: string; scriptId?: string; scriptTitle: string },
  scripts: { id: string; title: string; lines: { text: string }[] }[],
): { meaning: string; source: string } {
  return {
    meaning: card.meaning.split('\n')[0]?.trim() ?? '',
    source: manuscriptTitle(card, scripts),
  }
}

/** A non-empty 查找 that hits nothing. Null when the field is blank or something matches. */
export function searchMissLabel(
  query: string,
  cards: { lemma: string; reading: string; meaning: string }[],
): string | null {
  if (!query.trim()) return null
  if (cards.some((card) => matchesDeckQuery(card, query))) return null
  return '没有找到。'
}

export function matchesDeckQuery(card: { lemma: string; reading: string; meaning: string }, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return true
  return [card.lemma, card.reading, card.meaning].some((part) => part.toLocaleLowerCase().includes(needle))
}

export function cardsInView<T extends { deckId: string; lemma: string; reading: string; meaning: string }>(
  cards: T[],
  deckId: string,
  query: string,
): T[] {
  return cards.filter((card) => card.deckId === deckId && matchesDeckQuery(card, query))
}

/** Filtered review lists the visible ids. An empty filter does not open a session. */
export function reviewHref(deckId: string, visible: { id: string }[], query: string, narrowed = Boolean(query.trim())): string | null {
  if (visible.length === 0) return null
  if (!narrowed) return `/review?deck=${encodeURIComponent(deckId)}`
  return `/review?deck=${encodeURIComponent(deckId)}&cards=${visible.map((card) => card.id).join(',')}`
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

export type ReviewSlice = {
  source: string | null
  deckId: string
  scope: 'due' | 'all'
  cardIds?: ReadonlySet<string> | null
}

type SliceCard = Pick<KnowledgeCard, 'id' | 'deckId' | 'scriptId' | 'scriptTitle' | 'examples' | 'suspended'> & {
  fsrs: { due: string }
}

/** Cards the countdown and 全部过一遍 may mention. Source, deck, and scope stay put. */
export function cardsInReview(cards: SliceCard[], slice: ReviewSlice, scripts: ScriptRef[]): SliceCard[] {
  return cards.filter((card) => {
    if (slice.deckId !== 'all' && card.deckId !== slice.deckId) return false
    if (slice.cardIds && !slice.cardIds.has(card.id)) return false
    if (slice.source && !cardInSource(card, slice.source, scripts)) return false
    if (card.suspended) return false
    return true
  })
}

/** Widens 到期 to 全部 without leaving the manuscript or the deck. */
export function walkAllSlice(slice: ReviewSlice): ReviewSlice {
  return { ...slice, scope: 'all' }
}

export function reviewCountdown(cards: SliceCard[], slice: ReviewSlice, scripts: ScriptRef[], now: Date): string | null {
  return soonestDue(
    cardsInReview(cards, slice, scripts).map((card) => card.fsrs.due),
    now,
  )
}

export function readerJumpFor(
  card: Pick<KnowledgeCard, 'scriptId' | 'scriptTitle' | 'sentence' | 'lemma' | 'surface' | 'lineIndex'>,
  scripts: ScriptRef[],
): ReaderJump | null {
  const script = scriptForCard(card, scripts)
  if (!script) return null
  const indexed = card.lineIndex
  const indexedLine = indexed === undefined ? undefined : script.lines[indexed]
  if (card.sentence && indexedLine?.text === card.sentence) {
    return { scriptId: script.id, lineIndex: indexed!, lemma: card.lemma }
  }
  if (card.sentence) {
    const exact = script.lines.findIndex((line) => line.text === card.sentence)
    if (exact >= 0) return { scriptId: script.id, lineIndex: exact, lemma: card.lemma }
    return null
  }
  const needle = card.surface || card.lemma
  const found = script.lines.findIndex((line) => line.text.includes(needle))
  if (found < 0) return null
  return { scriptId: script.id, lineIndex: found, lemma: card.lemma }
}

export function readerHref(jump: ReaderJump): string {
  const query = new URLSearchParams({
    script: jump.scriptId,
    line: String(jump.lineIndex),
    lemma: jump.lemma,
  })
  return `/?${query.toString()}`
}

/** Opens the card’s manuscript. Null when that manuscript is not on this machine. */
export function returnToScriptHref(
  card: Pick<KnowledgeCard, 'scriptId' | 'scriptTitle' | 'sentence' | 'lemma' | 'surface' | 'lineIndex'>,
  scripts: ScriptRef[],
): string | null {
  const script = scriptForCard(card, scripts)
  if (!script) return null
  const jump = readerJumpFor(card, scripts)
  if (jump) return readerHref(jump)
  return `/?script=${encodeURIComponent(script.id)}`
}

export type BatchLine = {
  tokens: AnalyzedToken[]
  sentence: string
  speaker?: string
  scriptTitle?: string
  scriptId?: string
  lineIndex?: number
}

export function batchLabel(count: number, deckName: string): string {
  if (count <= 0) return `都已在${deckName}里`
  return `将加入 ${count} 张`
}

export const READER_HINT = '← → 选词 · Enter 加入 · K 已熟 · Esc 取消'

export function planBatch(
  lines: BatchLine[],
  cards: KnowledgeCard[],
  deckId: string,
  known: ReadonlySet<string> = new Set(),
): CardDraft[] {
  const seen = new Set<string>([...savedLemmas(cards, deckId), ...known])
  const drafts: CardDraft[] = []
  for (const line of lines) {
    line.tokens.forEach((token, index) => {
      if (!isContentWord(token) || seen.has(token.lemma)) return
      seen.add(token.lemma)
      const base = draftWordCard({
        tokens: line.tokens,
        index,
        sentence: line.sentence,
        speaker: line.speaker,
        scriptTitle: line.scriptTitle,
        scriptId: line.scriptId,
        lineIndex: line.lineIndex,
        deckId,
      })
      const entry = lookupLex(token.lemma, token.reading, token.pos, token.posDetail)
      drafts.push(
        withFirstExample(
          withNewWordFields(
            base,
            prefillNewWord({
              tokenReading: token.reading,
              lexiconReading: entry?.reading,
              lexiconMeanings: entry?.meanings,
              localExplanation: explainLocally(line.tokens, index),
            }),
          ),
        ),
      )
    })
  }
  return drafts
}

export type UndoEntry = {
  before: KnowledgeCard
  grade: GradeName
  /** Where the card sat in the session queue before the grade. */
  index?: number
  /** Moved to the end of this round. The stored schedule stays as it was. */
  snooze?: boolean
}

export type StoredSitting = {
  id: string
  scope: 'due' | 'all'
  deckId: string
  filterKey: string
  entries: UndoEntry[]
}

/** A sitting lasts for one deck. Manuscript, 到期 / 全部, and the deck label do not clear it. */
export function sameSitting(sitting: StoredSitting | null | undefined, deckId: string): boolean {
  return Boolean(sitting && sitting.deckId === deckId)
}

export function undoInView(entry: UndoEntry | undefined, visible: { id: string }[]): boolean {
  if (!entry?.before?.id) return false
  return visible.some((card) => card.id === entry.before.id)
}

export function canUndo(cards: KnowledgeCard[], entry: UndoEntry | undefined): boolean {
  if (!entry?.before?.id || !entry.before.fsrs) return false
  const current = cards.find((card) => card.id === entry.before.id)
  if (!current) return false
  if (entry.snooze) return true
  return (
    current.fsrs.due !== entry.before.fsrs.due ||
    current.fsrs.reps !== entry.before.fsrs.reps ||
    current.fsrs.stability !== entry.before.fsrs.stability
  )
}

export function liveUndoStack(cards: KnowledgeCard[], entries: UndoEntry[]): UndoEntry[] {
  const safe = [...entries]
  while (safe.length > 0 && !canUndo(cards, safe[safe.length - 1])) safe.pop()
  return safe
}

export function applyUndo(cards: KnowledgeCard[], entry: UndoEntry): KnowledgeCard[] {
  if (!canUndo(cards, entry)) return cards
  if (entry.snooze) return cards
  return cards.map((card) => (card.id === entry.before.id ? { ...card, fsrs: entry.before.fsrs } : card))
}

/** The graded card returns to its earlier queue slot, with the FSRS state from before the grade. */
export function restoredReview(cards: KnowledgeCard[], entry: UndoEntry): { cards: KnowledgeCard[]; index: number } {
  return { cards: applyUndo(cards, entry), index: entry.index ?? 0 }
}

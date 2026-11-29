import { formatInterval } from './interval.ts'

export type StudyMode = 'read' | 'gloss' | 'context'

export const STUDY_MODES: StudyMode[] = ['read', 'gloss', 'context']

export const STUDY_MODE_LABEL: Record<StudyMode, string> = {
  read: '认读',
  gloss: '释义',
  context: '语境',
}

export const DEFAULT_STUDY_MODE: StudyMode = 'read'

export type FacePlan = {
  lemma: boolean
  reading: boolean
  meaning: boolean
  cloze: boolean
  sentence: boolean
}

const hidden: FacePlan = {
  lemma: false,
  reading: false,
  meaning: false,
  cloze: false,
  sentence: false,
}

const answer: FacePlan = {
  lemma: true,
  reading: true,
  meaning: true,
  cloze: false,
  sentence: true,
}

export function facePlan(mode: StudyMode, revealed: boolean): FacePlan {
  if (revealed) return answer
  if (mode === 'read') return { ...hidden, lemma: true, cloze: true }
  if (mode === 'gloss') return { ...hidden, lemma: true, reading: true }
  return { ...hidden, cloze: true }
}

/** 认读正面不朗读。词已经露出来时才读词；整句只在背面。 */
export function reviewSpeechControls(mode: StudyMode, revealed: boolean): { word: boolean; sentence: boolean } {
  if (!revealed && mode === 'read') return { word: false, sentence: false }
  const plan = facePlan(mode, revealed)
  return {
    word: plan.lemma,
    sentence: plan.sentence,
  }
}

export type ReviewPhase = 'no-cards' | 'none-due' | 'card' | 'complete'

export function reviewPhase(input: {
  poolCount: number
  queueCount: number
  seen: number
  scope: 'due' | 'all'
  index: number
}): ReviewPhase {
  if (input.poolCount === 0) return 'no-cards'
  const finished =
    input.scope === 'due'
      ? input.queueCount === 0 && input.seen > 0
      : input.index >= input.queueCount && input.seen > 0
  if (finished) return 'complete'
  if (input.scope === 'due' && input.queueCount === 0) return 'none-due'
  if (input.queueCount === 0) return 'complete'
  return 'card'
}

export type SessionTally = {
  reviewed: number
  again: number
  hard: number
  good: number
  easy: number
}

export function emptyTally(): SessionTally {
  return { reviewed: 0, again: 0, hard: 0, good: 0, easy: 0 }
}

export function sessionEndActions(canUndo: boolean): readonly ['回到阅读'] | readonly ['回到阅读', '撤销上一张'] {
  return canUndo ? ['回到阅读', '撤销上一张'] : ['回到阅读']
}

export function soonestDue(dues: string[], now: Date): string | null {
  const future = dues
    .map((due) => new Date(due))
    .filter((due) => due.getTime() > now.getTime())
    .sort((a, b) => a.getTime() - b.getTime())
  const next = future[0]
  if (!next) return null
  return `${formatInterval(now, next)}后`
}

/** Empty due-queue line. One manuscript says 此稿; one deck says 这一叠; every deck says 到期的. */
export function emptyDueCopy(countdown: string | null, manuscript = false, acrossDecks = false): string {
  if (countdown) return `下一张 ${countdown}。`
  if (manuscript) return '此稿先歇着。'
  if (acrossDecks) return '到期的先歇着。'
  return '这一叠先歇着。'
}

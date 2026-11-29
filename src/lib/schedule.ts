import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs'

export type GradeName = 'again' | 'hard' | 'good' | 'easy'

export const GRADE_ORDER: GradeName[] = ['again', 'hard', 'good', 'easy']

export const GRADE_LABEL: Record<GradeName, string> = {
  again: '重来',
  hard: '困难',
  good: '一般',
  easy: '容易',
}

const RATINGS: Record<GradeName, Grade> = {
  again: Rating.Again as Grade,
  hard: Rating.Hard as Grade,
  good: Rating.Good as Grade,
  easy: Rating.Easy as Grade,
}

const scheduler = fsrs({
  enable_fuzz: false,
  enable_short_term: true,
})

export type StoredFsrs = {
  due: string
  stability: number
  difficulty: number
  elapsed_days: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  state: number
  last_review?: string
}

function toStored(card: Card): StoredFsrs {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: Number(card.state),
    last_review: card.last_review ? card.last_review.toISOString() : undefined,
  }
}

function toCard(stored: StoredFsrs): Card {
  return {
    due: new Date(stored.due),
    stability: stored.stability,
    difficulty: stored.difficulty,
    elapsed_days: stored.elapsed_days,
    scheduled_days: stored.scheduled_days,
    learning_steps: stored.learning_steps,
    reps: stored.reps,
    lapses: stored.lapses,
    state: stored.state as Card['state'],
    last_review: stored.last_review ? new Date(stored.last_review) : undefined,
  }
}

export function emptyFsrs(now: Date): StoredFsrs {
  return toStored(createEmptyCard(now))
}

export function gradeFsrs(stored: StoredFsrs, grade: GradeName, now: Date): StoredFsrs {
  const next = scheduler.next(toCard(stored), now, RATINGS[grade])
  return toStored(next.card)
}

export function previewFsrs(stored: StoredFsrs, now: Date): Record<GradeName, Date> {
  const log = scheduler.repeat(toCard(stored), now)
  return {
    again: log[Rating.Again].card.due,
    hard: log[Rating.Hard].card.due,
    good: log[Rating.Good].card.due,
    easy: log[Rating.Easy].card.due,
  }
}

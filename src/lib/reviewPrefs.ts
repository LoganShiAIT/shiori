export const SPEECH_RATES = [0.8, 1, 1.15] as const

export type SpeechRate = (typeof SPEECH_RATES)[number]

export type ReviewFront = 'lemma' | 'context'

export type SpeechPrefs = {
  rate: SpeechRate
  auto: boolean
  front: ReviewFront
}

export const DEFAULT_SPEECH_PREFS: SpeechPrefs = {
  rate: 1,
  auto: false,
  front: 'lemma',
}

export const REVIEW_HINT = 'Space 翻面 · 1–4 评分 · R 朗读 · A 慢速再听 · S 稍后再看 · Z 撤回'

const STORAGE_KEY = 'shiori.speech'

export type PrefStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function speechRateLabel(rate: SpeechRate): string {
  if (rate === 0.8) return '0.8×'
  if (rate === 1.15) return '1.15×'
  return '1.0×'
}

export function normalizeSpeechRate(value: unknown): SpeechRate {
  const rate = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN
  if (Math.abs(rate - 0.8) < 0.001) return 0.8
  if (Math.abs(rate - 1.15) < 0.001) return 1.15
  if (Math.abs(rate - 1) < 0.001) return 1
  return DEFAULT_SPEECH_PREFS.rate
}

export function normalizeReviewFront(value: unknown): ReviewFront {
  return value === 'context' ? 'context' : 'lemma'
}

/** The front switch is 例句, so it does not share a name with the 语境 study mode. */
export function reviewFrontLabel(front: ReviewFront): '词头' | '例句' {
  return front === 'context' ? '例句' : '词头'
}

export function loadSpeechPrefs(store: PrefStore | null): SpeechPrefs {
  if (!store) return { ...DEFAULT_SPEECH_PREFS }
  const raw = store.getItem(STORAGE_KEY)
  if (!raw) return { ...DEFAULT_SPEECH_PREFS }
  try {
    const parsed = JSON.parse(raw) as Partial<SpeechPrefs>
    return {
      rate: normalizeSpeechRate(parsed.rate),
      auto: parsed.auto === true,
      front: normalizeReviewFront(parsed.front),
    }
  } catch {
    return { ...DEFAULT_SPEECH_PREFS }
  }
}

export function saveSpeechPrefs(store: PrefStore | null, prefs: SpeechPrefs): SpeechPrefs {
  const next: SpeechPrefs = {
    rate: normalizeSpeechRate(prefs.rate),
    auto: prefs.auto === true,
    front: normalizeReviewFront(prefs.front),
  }
  store?.setItem(STORAGE_KEY, JSON.stringify(next))
  return next
}

export function browserPrefStore(): PrefStore | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

export function currentSpeechRate(): SpeechRate {
  return loadSpeechPrefs(browserPrefStore()).rate
}

/** A missing sentence falls back to the headword face. */
export function shownFront(front: ReviewFront, sentence: string): ReviewFront {
  if (front === 'context' && sentence.trim()) return 'context'
  return 'lemma'
}

export function contextPieces(
  sentence: string,
  span: { start: number; end: number } | null,
): { text: string; marked: boolean }[] {
  if (!span || span.end <= span.start) return [{ text: sentence, marked: false }]
  return [
    { text: sentence.slice(0, span.start), marked: false },
    { text: sentence.slice(span.start, span.end), marked: true },
    { text: sentence.slice(span.end), marked: false },
  ].filter((piece) => piece.text)
}

/** What auto-read speaks. The context front hears the line; the back hears the reading. */
export function autoSpeechText(
  front: ReviewFront,
  revealed: boolean,
  card: { lemma: string; reading: string; sentence: string },
): string {
  const shown = shownFront(front, card.sentence)
  const word = card.reading.trim() || card.lemma.trim()
  const line = card.sentence.trim()
  if (!revealed) return shown === 'context' ? line : word
  if (shown === 'context') return word
  return line || word
}

/** Editing a card, or typing in a field, must not grade, flip, speak, or undo. */
export function reviewKeysSuppressed(editing: boolean, tag: string | null | undefined): boolean {
  if (editing) return true
  const name = tag?.toUpperCase() ?? ''
  return name === 'INPUT' || name === 'TEXTAREA' || name === 'SELECT'
}

export function reviewKeyWhen(
  editing: boolean,
  tag: string | null | undefined,
  key: string,
  revealed: boolean,
  undoReady: boolean,
): ReturnType<typeof reviewKeyAction> {
  const name = tag?.toUpperCase() ?? ''
  if (name === 'INPUT' || name === 'TEXTAREA' || name === 'SELECT') return 'none'
  if ((key === 'e' || key === 'E') && revealed) return 'edit'
  if (editing) return 'none'
  return reviewKeyAction(key, revealed, undoReady)
}

export function reviewKeyAction(
  key: string,
  revealed: boolean,
  undoReady: boolean,
): 'flip' | 'undo' | 'speak' | 'slow' | 'edit' | 'snooze' | 'again' | 'hard' | 'good' | 'easy' | 'none' {
  if (key === 'z' || key === 'Z') return undoReady ? 'undo' : 'none'
  if (key === 's' || key === 'S') return 'snooze'
  if (key === 'a' || key === 'A') return 'slow'
  if (key === 'r' || key === 'R') return 'speak'
  if (key === 'e' || key === 'E') return revealed ? 'edit' : 'none'
  if (key === ' ' || key === 'Enter') return revealed ? 'none' : 'flip'
  if (!revealed) return 'none'
  if (key === '1') return 'again'
  if (key === '2') return 'hard'
  if (key === '3') return 'good'
  if (key === '4') return 'easy'
  return 'none'
}

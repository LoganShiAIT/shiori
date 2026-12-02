import type { RecapCard } from './hardRecap.ts'

export const WRITE_NOTE_LABEL = '写入本稿笔记'
export const WROTE_NOTE_LABEL = '已写入'
export const OTHER_NOTE = '其他'
export const OTHER_NOTE_ID = 'other'

const STORAGE_KEY = 'shiori.studyNotes'

type PrefStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export type StudyNotes = Record<string, string>

export function normalizeStudyNotes(value: unknown): StudyNotes {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const notes: StudyNotes = {}
  for (const [key, text] of Object.entries(value as Record<string, unknown>)) {
    const id = key.trim()
    if (!id || typeof text !== 'string') continue
    const body = text.trim()
    if (!body) continue
    notes[id] = body
  }
  return notes
}

export function loadStudyNotes(store: PrefStore | null): StudyNotes {
  if (!store) return {}
  try {
    return normalizeStudyNotes(JSON.parse(store.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    return {}
  }
}

export function saveStudyNotes(store: PrefStore | null, notes: StudyNotes): StudyNotes {
  const next = normalizeStudyNotes(notes)
  store?.setItem(STORAGE_KEY, JSON.stringify(next))
  return next
}

export function noteTarget(card: Pick<RecapCard, 'scriptId'>): string {
  const id = card.scriptId?.trim() ?? ''
  return id || OTHER_NOTE_ID
}

export function hardNoteBlock(recap: string, words: readonly RecapCard[], other = false): string {
  const lines = [other ? `## ${OTHER_NOTE}` : '## 本轮难词', '', recap.trim(), '']
  for (const word of words) {
    const face = (word.surface || word.lemma).trim()
    const reading = word.reading.trim()
    const head = reading && reading !== face ? `${face}（${reading}）` : face
    if (!head) continue
    lines.push(`- ${head}`)
    const sentence = word.sentence?.trim() ?? ''
    if (sentence) lines.push(`  ${sentence}`)
  }
  return lines.join('\n').trim()
}

export function appendStudyNote(notes: StudyNotes, id: string, block: string): StudyNotes {
  const key = id.trim()
  const body = block.trim()
  if (!key || !body) return normalizeStudyNotes(notes)
  const current = notes[key]?.trim() ?? ''
  return { ...normalizeStudyNotes(notes), [key]: current ? `${current}\n\n${body}` : body }
}

export function journalForExport(notes: StudyNotes, scriptId: string | null): string {
  const own = scriptId ? (notes[scriptId]?.trim() ?? '') : ''
  const other = notes[OTHER_NOTE_ID]?.trim() ?? ''
  return [own, other].filter(Boolean).join('\n\n')
}

/** Incoming text is added when this browser does not already have that passage. */
export function mergeStudyNotes(local: StudyNotes | undefined, incoming: StudyNotes | undefined): StudyNotes {
  const merged = normalizeStudyNotes(local)
  for (const [id, text] of Object.entries(normalizeStudyNotes(incoming))) {
    if (merged[id]?.includes(text)) continue
    merged[id] = merged[id] ? `${merged[id]}\n\n${text}` : text
  }
  return merged
}

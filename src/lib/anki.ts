import { createKnowledgeCard, withFirstExample, type CardExample, type KnowledgeCard } from './cards.ts'

export type AnkiRow = {
  lemma: string
  reading: string
  meaning: string
  sentence: string
  explanation?: string
  note?: string
  source?: string
  deck: string
  suspended?: boolean
}

export const TSV_SUCCESS = (count: number) => `已读入 ${count} 张。`
export const BACKUP_SUCCESS = '已读入备份。'

function cell(value: string): string {
  return value.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>')
}

export function toAnkiTsv(rows: AnkiRow[]): string {
  const header = [
    '#separator:tab',
    '#html:true',
    '#columns:Front\tReading\tMeaning\tSentence\tExplanation\tNote\tSource\tDeck\tSuspended\tTags',
    '#tags column:10',
    '#deck column:8',
    '#suspended column:9',
  ].join('\n')
  const body = rows
    .map((row) =>
      [
        cell(row.lemma),
        cell(row.reading),
        cell(row.meaning),
        cell(row.sentence),
        cell(row.explanation ?? ''),
        cell(row.note ?? ''),
        cell(row.source ?? ''),
        cell(row.deck),
        row.suspended ? '1' : '0',
        'shiori',
      ].join('\t'),
    )
    .join('\n')
  return `${header}\n${body}\n`
}

function unescapeCell(value: string): string {
  return value.replace(/<br>/g, '\n')
}

function suspendedFlag(value: string): boolean {
  return /^(1|true|yes|搁置)$/i.test(value.trim())
}

export function parseAnkiTsv(text: string): { ok: true; rows: AnkiRow[] } | { ok: false; message: string } {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, message: '没有读到卡片。' }
  const lines = trimmed.split(/\r?\n/)
  const data = lines.filter((line) => line.trim() && !line.startsWith('#'))
  if (data.length === 0) return { ok: false, message: '没有读到卡片。' }
  if (!data.some((line) => line.includes('\t'))) return { ok: false, message: '这份文件不是 TSV。' }
  const header = lines.find((line) => line.startsWith('#columns:'))
  const names = header ? header.slice('#columns:'.length).split('\t') : []
  const rows: AnkiRow[] = []
  for (const line of data) {
    const cells = line.split('\t')
    const read = (name: string, index: number) => unescapeCell((names.includes(name) ? cells[names.indexOf(name)] : cells[index]) ?? '')
    const lemma = read('Front', 0).trim()
    if (!lemma) continue
    rows.push({
      lemma,
      reading: read('Reading', 1),
      meaning: read('Meaning', 2),
      sentence: read('Sentence', 3),
      explanation: read('Explanation', 4),
      note: read('Note', 5),
      source: read('Source', 6),
      deck: read('Deck', 7),
      suspended: names.includes('Suspended') ? suspendedFlag(read('Suspended', 8)) : false,
    })
  }
  if (rows.length === 0) return { ok: false, message: '没有读到卡片。' }
  return { ok: true, rows }
}

function keepText(local: string | undefined, incoming: string | undefined): string | undefined {
  const here = local?.trim() ?? ''
  const there = incoming?.trim() ?? ''
  return here || there || undefined
}

export function mergeAnkiRows(existing: KnowledgeCard[], rows: AnkiRow[], deckId: string, now: Date): { cards: KnowledgeCard[]; read: number } {
  const cards = [...existing]
  let read = 0
  for (const row of rows) {
    if (!row.lemma.trim()) continue
    read += 1
    const found = cards.find((card) => card.deckId === deckId && card.kind === 'word' && card.lemma === row.lemma)
    if (!found) {
      const example: CardExample | null = row.sentence
        ? { sentence: row.sentence, sentenceReading: '', speaker: '', scriptTitle: row.source }
        : null
      const created = createKnowledgeCard(
        withFirstExample({
          deckId,
          kind: 'word',
          lemma: row.lemma,
          reading: row.reading || row.lemma,
          meaning: row.meaning || row.lemma,
          sentence: row.sentence,
          sentenceReading: '',
          speaker: '',
          scriptTitle: row.source || '',
          explanation: row.explanation || '',
          note: row.note?.trim() || undefined,
          suspended: row.suspended || undefined,
          examples: example ? [example] : undefined,
        }),
        now,
      )
      cards.push({
        ...created,
        fsrs: { ...created.fsrs, due: now.toISOString(), reps: 0 },
      })
      continue
    }
    const examples = [...(found.examples ?? [])]
    if (row.sentence && !examples.some((item) => item.sentence === row.sentence)) {
      examples.push({ sentence: row.sentence, sentenceReading: '', speaker: '', scriptTitle: row.source })
    }
    const index = cards.indexOf(found)
    cards[index] = {
      ...found,
      fsrs: found.fsrs,
      reading: keepText(found.reading, row.reading) ?? found.reading,
      meaning: keepText(found.meaning, row.meaning) ?? found.meaning,
      note: keepText(found.note, row.note),
      suspended: found.suspended || row.suspended || undefined,
      examples: examples.length > 0 ? examples : found.examples,
    }
  }
  return { cards, read }
}

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/tab-separated-values;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

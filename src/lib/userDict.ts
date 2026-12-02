import { alignFurigana, toHiraganaReading, type Segment } from './furigana.ts'

export type UserDictEntry = {
  term: string
  reading: string
  meaning: string
  updatedAt: string
}

export const DICT_EMPTY = '还没有记入词典的词。'
export const DICT_STATUS = '已记入词典'
export const DICT_REMOVE = '移出词典'

type GlossToken = {
  surface: string
  lemma: string
  reading: string
  pos?: string
  segments?: Segment[]
}

export function dictTerm(value: string): string {
  return value.normalize('NFC').trim()
}

export function normalizeReading(value: string): string {
  return toHiraganaReading(value.normalize('NFC').trim())
}

export function entryTerm(token: { surface: string; lemma: string }): string {
  return dictTerm(token.surface) || dictTerm(token.lemma)
}

export function dictionarySaveLabel(saved: boolean): '记入词典' | '更新词典' {
  return saved ? '更新词典' : '记入词典'
}

export function userDictLabel(count: number): string {
  return `个人词典（${count}）`
}

function stamp(value: string): number {
  const time = Date.parse(value)
  return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY
}

function asEntry(value: unknown): UserDictEntry | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Partial<UserDictEntry>
  const term = typeof record.term === 'string' ? dictTerm(record.term) : ''
  if (!term) return null
  return {
    term,
    reading: typeof record.reading === 'string' ? normalizeReading(record.reading) : '',
    meaning: typeof record.meaning === 'string' ? record.meaning.normalize('NFC').trim() : '',
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '',
  }
}

function byTerm(left: UserDictEntry, right: UserDictEntry): number {
  return left.term.localeCompare(right.term, 'ja')
}

export function normalizeUserDictionary(value: unknown): UserDictEntry[] {
  if (!Array.isArray(value)) return []
  const map = new Map<string, UserDictEntry>()
  for (const item of value) {
    const entry = asEntry(item)
    if (!entry) continue
    const prev = map.get(entry.term)
    if (!prev || stamp(entry.updatedAt) >= stamp(prev.updatedAt)) map.set(entry.term, entry)
  }
  return [...map.values()].sort(byTerm)
}

export function upsertEntry(
  entries: readonly UserDictEntry[],
  input: { term: string; reading: string; meaning: string },
  now: Date,
): UserDictEntry[] {
  const term = dictTerm(input.term)
  const current = normalizeUserDictionary(entries)
  if (!term) return current
  const next: UserDictEntry = {
    term,
    reading: normalizeReading(input.reading),
    meaning: input.meaning.normalize('NFC').trim(),
    updatedAt: now.toISOString(),
  }
  return [...current.filter((entry) => entry.term !== term), next].sort(byTerm)
}

const DICT_HEADER = /^(词|词头|表面形|term|lemma)$/i

export type DictTsvRow = {
  term: string
  reading: string
  /** Null when the file has no meaning column. */
  meaning: string | null
}

/** Blank lines are ignored. A header is recognized only on the first filled line. */
export function parseDictTsv(text: string): DictTsvRow[] {
  const rows: DictTsvRow[] = []
  let sawData = false
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const cells = line.split('\t').map((cell) => cell.trim())
    if (!sawData && DICT_HEADER.test(cells[0] ?? '')) continue
    sawData = true
    const term = dictTerm(cells[0] ?? '')
    if (!term) continue
    rows.push({
      term,
      reading: cells[1] ?? '',
      meaning: cells.length >= 3 ? cells.slice(2).join(' ') : null,
    })
  }
  return rows
}

/** Later rows for the same surface win. A missing meaning column keeps the old gloss. */
export function mergeDictRows(
  current: readonly UserDictEntry[],
  rows: readonly DictTsvRow[],
  now: Date,
): { entries: UserDictEntry[]; imported: number } {
  let entries = normalizeUserDictionary(current)
  const seen = new Set<string>()
  for (const row of rows) {
    const existing = entries.find((entry) => entry.term === row.term)
    const meaning = row.meaning === null ? (existing?.meaning ?? '') : row.meaning
    entries = upsertEntry(entries, { term: row.term, reading: row.reading, meaning }, now)
    seen.add(row.term)
  }
  return { entries, imported: seen.size }
}

export function userDictTsv(entries: readonly UserDictEntry[]): string {
  const lines = ['词\t读音\t释义']
  for (const entry of normalizeUserDictionary(entries)) {
    lines.push([entry.term, entry.reading, entry.meaning].join('\t'))
  }
  return `${lines.join('\n')}\n`
}

export function dictImportNote(count: number): string {
  return count > 0 ? `已导入 ${count} 条` : '没有读到词条。'
}

export function removeEntry(entries: readonly UserDictEntry[], term: string): UserDictEntry[] {
  const key = dictTerm(term)
  return normalizeUserDictionary(entries).filter((entry) => entry.term !== key)
}

/** Surface first, then the dictionary form. */
export function entryForToken(entries: readonly UserDictEntry[], token: { surface: string; lemma: string }): UserDictEntry | undefined {
  const list = normalizeUserDictionary(entries)
  const surface = dictTerm(token.surface)
  const lemma = dictTerm(token.lemma)
  return list.find((entry) => entry.term === surface) ?? (lemma !== surface ? list.find((entry) => entry.term === lemma) : undefined)
}

export function preferredGloss(
  token: { surface: string; lemma: string; reading: string },
  lexicon: { reading?: string; meanings?: string[] } | undefined,
  entries: readonly UserDictEntry[],
): { reading: string; meanings: string[] | undefined; entry: UserDictEntry | undefined } {
  const entry = entryForToken(entries, token)
  return {
    reading: entry?.reading || lexicon?.reading || token.reading,
    meanings: entry?.meaning ? [entry.meaning] : lexicon?.meanings,
    entry,
  }
}

function readingEntry(entries: readonly UserDictEntry[], token: { surface: string; lemma: string }): UserDictEntry | undefined {
  const list = normalizeUserDictionary(entries)
  const surface = dictTerm(token.surface)
  const lemma = dictTerm(token.lemma)
  const onSurface = list.find((entry) => entry.term === surface && entry.reading)
  if (onSurface) return onSurface
  if (surface !== lemma) return undefined
  return list.find((entry) => entry.term === lemma && entry.reading)
}

/** Custom readings replace the tokenizer on the matched surface. Symbols stay put. */
export function applyUserReadings<T extends GlossToken>(tokens: readonly T[], entries: readonly UserDictEntry[]): T[] {
  if (entries.length === 0) return tokens as T[]
  let changed = false
  const next = tokens.map((token) => {
    if (token.pos === '記号') return token
    const entry = readingEntry(entries, token)
    if (!entry || entry.reading === token.reading) return token
    changed = true
    return { ...token, reading: entry.reading, segments: alignFurigana(token.surface, entry.reading) }
  })
  return changed ? next : (tokens as T[])
}

export function listedUserDict(entries: readonly UserDictEntry[], query: string): UserDictEntry[] {
  const needle = query.trim().toLocaleLowerCase()
  const list = normalizeUserDictionary(entries)
  if (!needle) return list
  return list.filter((entry) => [entry.term, entry.reading, entry.meaning].some((part) => part.toLocaleLowerCase().includes(needle)))
}

/** A newer copy of the same word replaces the local one. Older copies do not. */
export function mergeUserDictionary(local: readonly UserDictEntry[], incoming: readonly UserDictEntry[]): UserDictEntry[] {
  const map = new Map(normalizeUserDictionary(local).map((entry) => [entry.term, entry]))
  for (const entry of normalizeUserDictionary(incoming)) {
    const here = map.get(entry.term)
    if (!here) {
      map.set(entry.term, entry)
      continue
    }
    const hereTime = stamp(here.updatedAt)
    const thereTime = stamp(entry.updatedAt)
    if (thereTime > hereTime) map.set(entry.term, entry)
  }
  return [...map.values()].sort(byTerm)
}

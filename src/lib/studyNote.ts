export type MasteryCounts = { known: number; total: number }

export type NoteLine = {
  speaker?: string
  text: string
}

export type NoteWord = {
  lemma: string
  reading: string
  meaning: string
  count: number
  sentence: string
}

export type NoteCard = {
  lemma: string
  reading: string
  meaning: string
  note: string
}

export type NoteCardSource = {
  deckId: string
  lemma: string
  reading: string
  meaning: string
  note?: string
  scriptId?: string
  scriptTitle?: string
  examples?: readonly { scriptId?: string; scriptTitle?: string }[]
}

const BOOKMARKS = '书签台词'
const WORDS = '本稿生词'
const CARDS = '已制卡片'

/** Distinct content words, and how many of them are already known. */
export function masteryCounts(rows: readonly { known: boolean }[]): MasteryCounts {
  return {
    known: rows.filter((row) => row.known).length,
    total: rows.length,
  }
}

export function masteryLabel(known: number, total: number): string {
  return `已熟 ${known} / ${total} 词`
}

export function studyNoteFilename(title: string): string {
  const name = title.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim() || '原稿'
  return `${name}-笔记.md`
}

function flat(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function belongsToScript(card: NoteCardSource, script: { id: string | null; title: string }): boolean {
  const title = script.title.trim()
  const ids = [card.scriptId, ...(card.examples ?? []).map((item) => item.scriptId)].filter((id): id is string => Boolean(id))
  if (script.id && ids.includes(script.id)) return true
  if (ids.length > 0) return false
  const titles = [card.scriptTitle, ...(card.examples ?? []).map((item) => item.scriptTitle)]
  return title !== '' && titles.some((item) => item?.trim() === title)
}

/** Cards in this deck that were made from the manuscript. */
export function cardsForNote(
  cards: readonly NoteCardSource[],
  deckId: string,
  script: { id: string | null; title: string },
): NoteCard[] {
  return cards
    .filter((card) => card.deckId === deckId && belongsToScript(card, script))
    .map((card) => ({
      lemma: flat(card.lemma),
      reading: flat(card.reading),
      meaning: flat(card.meaning),
      note: flat(card.note ?? ''),
    }))
    .filter((card) => card.lemma)
    .sort((a, b) => a.lemma.localeCompare(b.lemma, 'ja'))
}

function head(lemma: string, reading: string, meaning: string, extra = ''): string {
  const read = reading && reading !== lemma ? `（${reading}）` : ''
  const rest = [meaning, extra].map(flat).filter(Boolean).join(' · ')
  return `- ${lemma}${read}${rest ? `　${rest}` : ''}`
}

/** A quiet Markdown note for Notion or Obsidian. Empty sections are left out. */
export function studyNoteMarkdown(input: {
  title: string
  sentenceCount: number
  known: number
  total: number
  bookmarks: readonly { line: NoteLine; translation?: string }[]
  words: readonly NoteWord[]
  cards: readonly NoteCard[]
  glosses?: readonly { line: NoteLine; translation: string }[]
  journal?: string
}): string {
  const title = flat(input.title) || '原稿'
  const parts = [`# ${title}`, '', `${input.sentenceCount} 句 · ${masteryLabel(input.known, input.total)}`]
  if (input.bookmarks.length > 0) {
    parts.push('', `## ${BOOKMARKS}`, '')
    input.bookmarks.forEach((item, index) => {
      if (index > 0) parts.push('')
      const speaker = flat(item.line.speaker ?? '')
      if (speaker) parts.push(speaker)
      parts.push(item.line.text.trim())
      const translation = flat(item.translation ?? '')
      if (translation) parts.push(`译文：${translation}`)
    })
  }
  if (input.glosses && input.glosses.length > 0) {
    parts.push('', '## 参考译文', '')
    input.glosses.forEach((item, index) => {
      if (index > 0) parts.push('')
      const speaker = flat(item.line.speaker ?? '')
      if (speaker) parts.push(speaker)
      parts.push(item.line.text.trim())
      parts.push(`译文：${flat(item.translation)}`)
    })
  }
  if (input.words.length > 0) {
    parts.push('', `## ${WORDS}`, '')
    input.words.forEach((word) => {
      parts.push(head(word.lemma, word.reading, word.meaning, `×${word.count}`))
      const sentence = word.sentence.trim()
      if (sentence) parts.push(`  ${sentence}`)
    })
  }
  if (input.cards.length > 0) {
    parts.push('', `## ${CARDS}`, '')
    input.cards.forEach((card) => {
      parts.push(head(card.lemma, card.reading, card.meaning))
      if (card.note) parts.push(`  ${card.note}`)
    })
  }
  const journal = input.journal?.trim() ?? ''
  if (journal) parts.push('', journal)
  return `${parts.join('\n')}\n`
}

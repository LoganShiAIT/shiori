export type ChapterLine = {
  type: string
  text: string
}

export type ChapterMark = {
  line: number
  title: string
}

const CHAPTER_WORD = String.raw`[0-9０-９一二三四五六七八九十百千零〇]+`
const CHAPTER = new RegExp(String.raw`^第\s*${CHAPTER_WORD}\s*[章話话幕回節节部]`)
const SCENE = /^(?:chapter|scene)\s+[0-9]+/i
const HASH = /^#{1,6}\s+\S/
const RULE = /^={2,}\s*\S.*\S\s*={2,}$/
const STANDALONE = new RegExp(
  String.raw`^【\s*(?:序章|序幕|尾声|尾聲|终章|終章|第\s*${CHAPTER_WORD}\s*[章話话幕回節节])\s*】$`,
)

/** A chapter heading. A spoken line such as 【小春】台词 is not one. */
export function isChapterTitle(text: string): boolean {
  const line = text.normalize('NFC').trim()
  if (!line) return false
  return CHAPTER.test(line) || SCENE.test(line) || HASH.test(line) || RULE.test(line) || STANDALONE.test(line)
}

export function chapterTitle(text: string): string {
  return text
    .normalize('NFC')
    .trim()
    .replace(/^#{1,6}\s+/, '')
    .replace(/^={2,}\s*/, '')
    .replace(/\s*={2,}$/, '')
    .trim()
}

/** Speech is never a chapter. Fewer than two headings means no contents. */
export function chapterMarks(lines: readonly ChapterLine[]): ChapterMark[] {
  const marks: ChapterMark[] = []
  lines.forEach((line, index) => {
    if (line.type === 'speech') return
    if (!isChapterTitle(line.text)) return
    const title = chapterTitle(line.text)
    if (!title) return
    marks.push({ line: index, title })
  })
  return marks
}

export function chapterTocLabel(count: number): string {
  return `目录 (${count})`
}

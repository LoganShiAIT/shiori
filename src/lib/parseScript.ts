export type ScriptLine =
  | { type: 'direction'; text: string }
  | { type: 'speech'; speaker: string; text: string }
  | { type: 'prose'; text: string }

const JAPANESE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/
const SPEAKER = /^([^：:（）()\s]{1,16})[：:](.+)$/
const BRACKET = /^【([^】]{1,16})】\s*(.*)$/
const QUOTED = /^([^「」\s：:]{1,16})\s*「([^」]*)」\s*$/
const SRT_TIME_LINE = /^\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,.]\d{3}/
const LEADING_STAMP = /^(?:\[\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\]\s*)+/

export function containsJapanese(text: string): boolean {
  return JAPANESE.test(text)
}

export function looksLikeSrt(raw: string): boolean {
  return raw.split(/\r?\n/).some((line) => SRT_TIME_LINE.test(line.trim()))
}

export function stripLeadingStamp(line: string): string {
  return line.replace(LEADING_STAMP, '')
}

function cleanCueLine(line: string): string {
  return line.replace(/\{\\[^}]*\}/g, '').replace(/<\/?[A-Za-z][^>]*>/g, '').trim()
}

/** Drop cue numbers and timestamps when the text is an .srt. Other scripts keep a lone number. */
export function stripSrtCues(raw: string): string {
  const text = raw.replace(/^\uFEFF/, '')
  if (!looksLikeSrt(text)) return text
  const kept = text.split(/\r?\n/).flatMap((line) => {
    const trimmed = line.trim()
    if (!trimmed) return ['']
    if (/^\d+$/.test(trimmed)) return []
    if (SRT_TIME_LINE.test(trimmed)) return []
    const cleaned = cleanCueLine(trimmed)
    return cleaned ? [cleaned] : []
  })
  return kept.join('\n')
}

function hasLeadingStamp(text: string): boolean {
  return text.split(/\r?\n/).some((line) => LEADING_STAMP.test(line.trim()))
}

/** Text stored with a paste: .srt scaffolding and log stamps come off, ordinary scripts stay as typed. */
export function prepareScriptText(raw: string): string {
  const bomless = raw.replace(/^\uFEFF/, '')
  const trimmed = bomless.trim()
  if (!trimmed) return ''
  if (looksLikeSrt(bomless)) return stripSrtCues(bomless).trim()
  if (!hasLeadingStamp(trimmed)) return trimmed
  return trimmed
    .split(/\r?\n/)
    .map((line) => stripLeadingStamp(line.trim()))
    .filter((line) => line.length > 0)
    .join('\n')
    .trim()
}

function unwrapDialogue(text: string): string {
  const trimmed = text.trim()
  const wrapped = trimmed.match(/^「([^」]*)」$/)
  if (!wrapped) return trimmed
  return wrapped[1]?.trim() ?? ''
}

function bareSpeaker(text: string): string | null {
  const bracket = text.match(/^【([^】]{1,16})】$/)
  const colon = text.match(/^([^：:（）()\s]{1,16})[：:]$/)
  const name = (bracket?.[1] ?? colon?.[1])?.trim()
  if (!name || name.includes('、')) return null
  return name
}

function parseLine(line: string): ScriptLine {
  const wrapped = line.match(/^（(.+)）$/) ?? line.match(/^\((.+)\)$/)
  if (wrapped?.[1]) {
    const inner = wrapped[1].trim()
    return { type: 'direction', text: `（${inner}）` }
  }
  const bracket = line.match(BRACKET)
  if (bracket) {
    const speaker = bracket[1]?.trim() ?? ''
    const said = unwrapDialogue(bracket[2] ?? '')
    if (speaker && said && !speaker.includes('、')) return { type: 'speech', speaker, text: said }
  }
  const quoted = line.match(QUOTED)
  const quoteSpeaker = quoted?.[1]?.trim()
  const quoteText = quoted?.[2]?.trim()
  if (quoteSpeaker && quoteText && !quoteSpeaker.includes('、')) {
    return { type: 'speech', speaker: quoteSpeaker, text: quoteText }
  }
  const speech = line.match(SPEAKER)
  const speaker = speech?.[1]
  const said = speech?.[2]
  if (speaker && said && !speaker.includes('、')) {
    return { type: 'speech', speaker, text: said.trim() }
  }
  return { type: 'prose', text: line }
}

function mergeBareSpeakers(lines: ScriptLine[]): ScriptLine[] {
  const merged: ScriptLine[] = []
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const next = lines[index + 1]
    if (line?.type === 'prose' && next?.type === 'prose') {
      const speaker = bareSpeaker(line.text)
      if (speaker && containsJapanese(next.text)) {
        merged.push({ type: 'speech', speaker, text: next.text })
        index += 1
        continue
      }
    }
    if (line) merged.push(line)
  }
  return merged
}

export function parseScript(raw: string): ScriptLine[] {
  const body = stripSrtCues(raw)
  const lines = body
    .split(/\r?\n/)
    .map((line) => stripLeadingStamp(line.trim()))
    .filter((line) => line.length > 0)
    .map(parseLine)
  return mergeBareSpeakers(lines)
}

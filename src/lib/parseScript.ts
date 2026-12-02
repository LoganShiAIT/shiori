import { splitCue } from './bilingualSrt.ts'

export type ScriptLine =
  | { type: 'direction'; text: string }
  | { type: 'speech'; speaker: string; text: string }
  | { type: 'prose'; text: string }

const JAPANESE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/
const SPEAKER = /^([^：:（）()\s]{1,16})[：:](.+)$/
const BRACKET = /^【([^】]{1,16})】\s*(.*)$/
const QUOTED = /^([^「」\s：:]{1,16})\s*「([^」]*)」\s*$/
const CUE_TIME = /^(?:\d{1,2}:)?\d{2}:\d{2}[,.]\d{1,3}\s*-->/
const LEADING_STAMP = /^(?:\[\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\]\s*)+/

export function containsJapanese(text: string): boolean {
  return JAPANESE.test(text)
}

export function looksLikeSrt(raw: string): boolean {
  return raw.split(/\r?\n/).some((line) => CUE_TIME.test(line.trim()))
}

export function looksLikeVtt(raw: string): boolean {
  return /^WEBVTT\b/i.test(raw.replace(/^\uFEFF/, '').trim())
}

export function looksLikeAss(raw: string): boolean {
  return /\[Events\]/i.test(raw) && /^\s*Dialogue\s*:/im.test(raw)
}

export function looksLikeSubtitle(raw: string): boolean {
  const text = raw.replace(/^\uFEFF/, '')
  return looksLikeAss(text) || looksLikeVtt(text) || looksLikeSrt(text)
}

export function stripLeadingStamp(line: string): string {
  return line.replace(LEADING_STAMP, '')
}

function cleanCueLine(line: string): string[] {
  const voiced = line
    .replace(/<v\.([^>\s]+)>/gi, '【$1】')
    .replace(/<v\s+([^>]+)>/gi, (_, name: string) => `【${name.trim()}】`)
  return voiced
    .replace(/\{[^}]*\}/g, '')
    .replace(/<\/?[A-Za-z][^>]*>/g, '')
    .replace(/\\[Nn]/g, '\n')
    .replace(/\\h/g, ' ')
    .split('\n')
    .map((part) => part.trim())
    .filter(Boolean)
}

function timedCueBlocks(raw: string): string[][] {
  return raw
    .replace(/^\uFEFF/, '')
    .split(/\r?\n\s*\r?\n/)
    .flatMap((block) => {
      const rows = block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
      if (rows.length === 0 || /^(WEBVTT|NOTE|STYLE|REGION)\b/i.test(rows[0] ?? '')) return []
      if (!rows.some((line) => CUE_TIME.test(line))) return []
      const timeAt = rows.findIndex((line) => CUE_TIME.test(line))
      const body = rows
        .slice(timeAt + 1)
        .filter((line) => !CUE_TIME.test(line) && !/^\d+$/.test(line))
        .flatMap(cleanCueLine)
      return body.length > 0 ? [body] : []
    })
}

function assCueBlocks(raw: string): string[][] {
  const events = raw.split(/\[Events\]/i)[1] ?? raw
  const formatLine = events.split(/\r?\n/).find((line) => /^\s*Format\s*:/i.test(line))
  const fields = (formatLine ?? 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text')
    .replace(/^\s*Format\s*:\s*/i, '')
    .split(',')
    .map((field) => field.trim().toLowerCase())
  const textAt = fields.indexOf('text')
  const nameAt = fields.indexOf('name')
  const cues: string[][] = []
  for (const row of events.split(/\r?\n/)) {
    if (!/^\s*Dialogue\s*:/i.test(row)) continue
    const parts = row.replace(/^\s*Dialogue\s*:\s*/i, '').split(',')
    if (textAt < 0 || parts.length <= textAt) continue
    const name = nameAt >= 0 ? (parts[nameAt] ?? '').trim() : ''
    const lines = cleanCueLine(parts.slice(textAt).join(','))
    if (lines.length === 0) continue
    const speaker = name && !/^(?:\*|default)$/i.test(name) ? name : ''
    if (speaker && !lines[0]?.startsWith('【')) lines[0] = `【${speaker}】${lines[0]}`
    cues.push(lines)
  }
  return cues
}

function subtitleCues(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '')
  if (looksLikeAss(text)) return assCueBlocks(text)
  return timedCueBlocks(text)
}

export type ReferenceGloss = {
  index: number
  text: string
  translation: string
}

/** Drop cue numbers and timestamps. A Chinese reference line is kept out of the script. */
export function stripSrtCues(raw: string): string {
  const text = raw.replace(/^\uFEFF/, '')
  if (!looksLikeSubtitle(text)) return text
  return subtitleCues(text)
    .flatMap((lines) => splitCue(lines).keep)
    .join('\n')
}

/** Chinese lines from a bilingual subtitle, aligned to the parsed Japanese lines. */
export function referenceGlosses(raw: string): ReferenceGloss[] {
  if (!looksLikeSubtitle(raw)) return []
  const glosses: ReferenceGloss[] = []
  let index = 0
  for (const lines of subtitleCues(raw)) {
    const cue = splitCue(lines)
    const parsed = parsePlain(cue.keep.join('\n'))
    const target = parsed[parsed.length - 1]
    if (cue.translation && target) glosses.push({ index: index + parsed.length - 1, text: target.text, translation: cue.translation })
    index += parsed.length
  }
  return glosses
}

function hasLeadingStamp(text: string): boolean {
  return text.split(/\r?\n/).some((line) => LEADING_STAMP.test(line.trim()))
}

/** Text stored with a paste: .srt scaffolding and log stamps come off, ordinary scripts stay as typed. */
export function prepareScriptText(raw: string): string {
  const bomless = raw.replace(/^\uFEFF/, '')
  const trimmed = bomless.trim()
  if (!trimmed) return ''
  if (looksLikeSubtitle(bomless)) return stripSrtCues(bomless).trim()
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

function parsePlain(raw: string): ScriptLine[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => stripLeadingStamp(line.trim()))
    .filter((line) => line.length > 0)
    .map(parseLine)
  return mergeBareSpeakers(lines)
}

export function parseScript(raw: string): ScriptLine[] {
  return parsePlain(stripSrtCues(raw))
}

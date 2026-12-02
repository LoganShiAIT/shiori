import { LEXICON, type LexEntry } from '../data/lexicon.ts'
import type { AnalyzedToken } from './tokens.ts'

const byLemma = new Map<string, LexEntry[]>()
for (const entry of LEXICON) {
  const list = byLemma.get(entry.lemma) ?? []
  list.push(entry)
  byLemma.set(entry.lemma, list)
}

function sharedPrefix(left: string, right: string): number {
  const a = [...left]
  const b = [...right]
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1
  return i
}

/** Inflected surfaces try the dictionary form when the surface itself is not an entry. */
export function lookupToken(token: {
  surface: string
  lemma: string
  reading?: string
  pos?: string
  posDetail?: string
}): LexEntry | undefined {
  const byLemma = lookupLex(token.lemma, token.reading, token.pos, token.posDetail)
  if (token.surface === token.lemma || byLemma) return byLemma
  return lookupLex(token.surface, token.reading, token.pos, token.posDetail)
}

export function lookupLex(
  lemma: string,
  surfaceReading?: string,
  pos?: string,
  posDetail?: string,
): LexEntry | undefined {
  const hits = byLemma.get(lemma)
  if (!hits || hits.length === 0) return undefined
  if (hits.length === 1) return hits[0]

  let best = hits[0]!
  let bestScore = -1
  for (const hit of hits) {
    let score = surfaceReading ? sharedPrefix(surfaceReading, hit.reading) : 0
    if (surfaceReading && surfaceReading === hit.reading) score += 10
    if (hit.posHint && (hit.posHint === pos || hit.posHint === posDetail)) score += 20
    if (score > bestScore) {
      best = hit
      bestScore = score
    }
  }
  return best
}

const CONTENT_POS = new Set(['名詞', '動詞', '形容詞', '形容動詞', '副詞'])
const SKIP_DETAIL = new Set(['非自立', '接尾', '数'])

export function summarizeContent(tokens: AnalyzedToken[]): string {
  const seen = new Set<string>()
  const lines: string[] = []
  for (const token of tokens) {
    if (!CONTENT_POS.has(token.pos)) continue
    if (SKIP_DETAIL.has(token.posDetail)) continue
    const entry = lookupLex(token.lemma, token.reading, token.pos, token.posDetail)
    if (!entry) continue
    const key = `${entry.lemma}:${entry.reading}`
    if (seen.has(key)) continue
    seen.add(key)
    lines.push(`${entry.lemma}　${entry.meanings[0]}`)
    if (lines.length >= 8) break
  }
  return lines.join('\n')
}

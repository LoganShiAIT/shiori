import { describe, expect, it } from 'vitest'
import { createKnowledgeCard, draftWordCard, withFirstExample } from './cards.ts'
import { planBatch } from './deckActions.ts'
import { showRuby } from './furiganaMode.ts'
import { exportBackup, mergeBackup, parseBackup } from './backup.ts'
import { defaultDeck, defaultPrefs, memoryStore } from './db.ts'
import { State } from 'ts-fsrs'
import {
  MASTERED_STABILITY_DAYS,
  isKnownLemma,
  isMasteredFsrs,
  knownButtonLabel,
  knownLemma,
  knownLemmas,
  knownStatusLine,
  normalizeKnownList,
  withKnown,
  type KnownCard,
} from './known.ts'
import type { AnalyzedToken } from './tokens.ts'

function token(surface: string, lemma = surface): AnalyzedToken {
  return {
    surface,
    lemma,
    reading: 'よみ',
    pos: '動詞',
    posDetail: '自立',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: [{ text: surface, ruby: 'よみ' }],
    clickable: true,
  }
}

function card(lemma: string, fsrs: KnownCard['fsrs']): KnownCard {
  return { kind: 'word', lemma, fsrs }
}

describe('known lemmas', () => {
  it('stores a dictionary form and drops blanks', () => {
    expect(knownLemma(' 食べる ')).toBe('食べる')
    expect(normalizeKnownList(['食べる', ' 食べる ', '', '窓', 3])).toEqual(['食べる', '窓'].sort((a, b) => a.localeCompare(b, 'ja')))
    expect(withKnown(['窓'], '食べる', true)).toEqual(normalizeKnownList(['窓', '食べる']))
    expect(withKnown(['食べる', '窓'], '食べる', false)).toEqual(normalizeKnownList(['窓']))
    expect(withKnown(['窓'], '   ', true)).toEqual(['窓'])
  })

  it('treats a conjugated surface as known when its dictionary form is marked', () => {
    const manual = ['食べる']
    expect(isKnownLemma('食べる', manual, [])).toBe(true)
    expect(isKnownLemma('食べた', manual, [])).toBe(false)
    const known = knownLemmas(manual, [])
    expect(showRuby('new', '食べる', known)).toBe(false)
    expect(showRuby('new', '窓', known)).toBe(true)
    expect(showRuby('all', '食べる', known)).toBe(true)
    const drafts = planBatch(
      [{ tokens: [token('食べた', '食べる'), token('窓', '窓')], sentence: '窓の外で食べた。' }],
      [],
      'shiori',
      known,
    )
    expect(drafts.map((draft) => draft.lemma)).toEqual(['窓'])
  })

  it('counts a review card once stability or the interval has settled', () => {
    const review = { state: State.Review, stability: MASTERED_STABILITY_DAYS, scheduled_days: 1 }
    const byInterval = { state: State.Review, stability: 4, scheduled_days: MASTERED_STABILITY_DAYS }
    const learning = { state: State.Learning, stability: 40, scheduled_days: 40 }
    const young = { state: State.Review, stability: 20, scheduled_days: 10 }
    expect(isMasteredFsrs(review)).toBe(true)
    expect(isMasteredFsrs(byInterval)).toBe(true)
    expect(isMasteredFsrs(learning)).toBe(false)
    expect(isMasteredFsrs(young)).toBe(false)
    expect(isMasteredFsrs({ state: State.Relearning, stability: 30, scheduled_days: 30 })).toBe(false)
    expect(isKnownLemma('食べる', [], [card('食べる', review)])).toBe(true)
    expect(isKnownLemma('食べる', [], [card('食べる', young)])).toBe(false)
    expect(isKnownLemma('食べる', [], [{ kind: 'sentence', lemma: '食べる', fsrs: review }])).toBe(false)
    const known = knownLemmas([], [card('食べる', review)])
    expect(showRuby('new', '食べる', known)).toBe(false)
    const made = createKnowledgeCard(
      withFirstExample(draftWordCard({ tokens: [token('食べる')], index: 0, sentence: '窓の外で食べた。', deckId: 'shiori' })),
      new Date('2026-04-01T00:00:00.000Z'),
    )
    const settled = { ...made, fsrs: { ...made.fsrs, ...review } }
    expect(planBatch([{ tokens: [token('食べた', '食べる'), token('窓')], sentence: '窓の外で食べた。' }], [settled], 'shiori')).toEqual(
      planBatch([{ tokens: [token('食べた', '食べる'), token('窓')], sentence: '窓の外で食べた。' }], [], 'shiori', known),
    )
    expect(knownButtonLabel(false)).toBe('标为已熟')
    expect(knownButtonLabel(true)).toBe('取消已熟')
    expect(knownStatusLine({ manual: true, inDeck: false, mastered: false })).toBe('已熟')
    expect(knownStatusLine({ manual: false, inDeck: true, mastered: true })).toBe('已熟')
    expect(knownStatusLine({ manual: false, inDeck: true, mastered: false })).toBe('已在牌组')
    expect(knownStatusLine({ manual: false, inDeck: false, mastered: false })).toBeNull()
  })

  it('remembers and clears a mark in the store', async () => {
    const store = memoryStore()
    expect((await store.load()).knownWords).toEqual([])
    await store.saveKnown([' 食べる ', '食べる', '窓'])
    expect((await store.load()).knownWords).toEqual(normalizeKnownList(['食べる', '窓']))
    await store.saveKnown(withKnown(['食べる', '窓'], '食べる', false))
    expect((await store.load()).knownWords).toEqual(normalizeKnownList(['窓']))
  })

  it('writes knownWords and still reads a backup from before that field', () => {
    const now = new Date('2026-04-02T00:00:00.000Z')
    const deck = defaultDeck(now)
    const file = exportBackup(
      { decks: [deck], cards: [], scripts: [], prefs: defaultPrefs(), knownWords: ['食べる', ' 窓 ', '食べる'] },
      now,
    )
    expect(file.knownWords).toEqual(normalizeKnownList(['食べる', '窓']))
    const parsed = parseBackup(JSON.stringify(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const legacy = parseBackup(JSON.stringify({ version: 1, decks: [deck], cards: [], exportedAt: now.toISOString() }))
    expect(legacy.ok).toBe(true)
    if (!legacy.ok) return
    expect(legacy.backup.knownWords).toEqual([])
    const merged = mergeBackup(
      { decks: [deck], cards: [], scripts: [], prefs: defaultPrefs(), knownWords: ['窓'] },
      parsed.backup,
    )
    expect(merged.knownWords).toEqual(normalizeKnownList(['食べる', '窓']))
    const kept = mergeBackup(
      { decks: [deck], cards: [], scripts: [], prefs: defaultPrefs(), knownWords: ['空'] },
      legacy.backup,
    )
    expect(kept.knownWords).toEqual(['空'])
  })
})

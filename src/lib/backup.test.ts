import { describe, expect, it } from 'vitest'
import { backupReadSummary, exportBackup, mergeBackup, parseBackup } from './backup.ts'
import { createKnowledgeCard, draftWordCard, withFirstExample, type KnowledgeCard } from './cards.ts'
import { defaultDeck, defaultPrefs, type Deck } from './db.ts'
import type { AnalyzedToken } from './tokens.ts'

function token(lemma: string): AnalyzedToken {
  return {
    surface: lemma,
    lemma,
    reading: 'よみ',
    pos: '名詞',
    posDetail: '一般',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: [{ text: lemma }],
    clickable: true,
  }
}

function card(lemma: string, deckId: string, reps: number, note?: string): KnowledgeCard {
  const made = createKnowledgeCard(
    withFirstExample(draftWordCard({ tokens: [token(lemma)], index: 0, sentence: `${lemma}の文。`, deckId })),
    new Date('2026-04-01T00:00:00.000Z'),
    `card-${lemma}`,
  )
  return { ...made, fsrs: { ...made.fsrs, reps }, note }
}

describe('backup', () => {
  const now = new Date('2026-04-02T00:00:00.000Z')
  const deck = defaultDeck(now)

  it('writes decks, cards, pastes, and preferences', () => {
    const file = exportBackup(
      {
        decks: [deck],
        cards: [{ ...card('手紙', deck.id, 2, '站台上的信'), suspended: true }],
        scripts: [
          {
            id: 'paste-9',
            title: '粘贴文本',
            titleZh: '粘贴文本',
            blurb: '',
            lines: [{ type: 'prose', text: '朝の駅。' }],
            sourceText: '朝の駅。',
            createdAt: now.toISOString(),
          },
        ],
        prefs: { ...defaultPrefs(), furigana: 'off' },
        knownWords: [],
      },
      now,
    )
    expect(file.version).toBe(1)
    expect(file.decks[0]?.name).toBe(deck.name)
    expect(file.cards[0]?.fsrs.reps).toBe(2)
    expect(file.cards[0]?.note).toBe('站台上的信')
    expect(file.cards[0]?.examples?.[0]?.sentence).toContain('手紙')
    expect(file.cards[0]?.suspended).toBe(true)
    expect(file.prefs.furigana).toBe('off')
    expect(file.scripts[0]?.sourceText).toBe('朝の駅。')
    expect(file.knownWords).toEqual([])
    const round = JSON.parse(JSON.stringify(file)) as typeof file
    expect(round.cards[0]?.suspended).toBe(true)
    expect(round.prefs.furigana).toBe('off')
    expect(round.scripts[0]?.lines[0]?.text).toBe('朝の駅。')
  })

  it('adds what is missing and does not downgrade a schedule or a newer note', () => {
    const local = card('手紙', deck.id, 3, '自己的注')
    const incomingDeck: Deck = { ...deck, id: 'other-deck', name: '旅行' }
    const older = card('手紙', deck.id, 1, '旧注')
    older.meaning = '旧释义'
    const fresh = card('空', incomingDeck.id, 0)
    fresh.id = 'card-空'
    const merged = mergeBackup(
      { decks: [deck], cards: [local], scripts: [], prefs: { ...defaultPrefs(), studyMode: 'gloss' }, knownWords: [] },
      {
        version: 1,
        exportedAt: now.toISOString(),
        decks: [deck, incomingDeck],
        cards: [older, fresh],
        scripts: [
          {
            id: 'paste-1',
            title: '粘贴文本',
            titleZh: '粘贴文本',
            blurb: '',
            lines: [{ type: 'prose', text: '朝の駅。' }],
            sourceText: '朝の駅。',
            createdAt: now.toISOString(),
          },
        ],
        prefs: defaultPrefs(),
        knownWords: [],
        userDictionary: [],
        marks: {},
        pins: ['paste-1'],
        lastSentences: { 'paste-1': 0 },
        today: { day: '2026-12-02', reviews: 1, added: 0 },
        characterVoices: {},
        studyNotes: {},
      },
    )
    const kept = merged.cards.find((item) => item.lemma === '手紙')
    expect(kept?.fsrs.reps).toBe(3)
    expect(kept?.note).toBe('自己的注')
    expect(kept?.meaning).toBe(local.meaning)
    expect(merged.decks.map((item) => item.name)).toContain('旅行')
    expect(merged.cards.some((item) => item.lemma === '空')).toBe(true)
    expect(merged.scripts).toHaveLength(1)
    expect(merged.prefs.studyMode).toBe('gloss')
    const restored = mergeBackup(
      { decks: [deck], cards: [local], scripts: [], prefs: { ...defaultPrefs(), studyMode: 'gloss', chosenDeckId: 'shiori' }, knownWords: [] },
      {
        version: 1,
        exportedAt: now.toISOString(),
        decks: [deck],
        cards: [],
        scripts: [],
        prefs: { ...defaultPrefs(), chosenDeckId: 'trip' },
        knownWords: [],
        userDictionary: [],
        marks: {},
        pins: [],
        lastSentences: {},
        today: { day: '2026-12-02', reviews: 0, added: 0 },
        characterVoices: {},
        studyNotes: {},
      },
    )
    expect(restored.prefs.chosenDeckId).toBe('trip')
    expect(restored.prefs.studyMode).toBe('gloss')
  })

  it('brings back titled pastes and an edited gloss through export and 读入', () => {
    const edited = card('傘', deck.id, 2, '留在图工室')
    edited.meaning = '一块儿'
    const file = exportBackup(
      {
        decks: [deck],
        cards: [edited],
        scripts: [
          {
            id: 'paste-rain',
            title: '雨停了',
            titleZh: '雨停了',
            blurb: '',
            lines: [
              { type: 'speech', speaker: '春', text: '雨が止んだ。' },
              { type: 'speech', speaker: '透', text: '傘を閉じよう。' },
            ],
            sourceText: '春：雨が止んだ。\n透：傘を閉じよう。',
            createdAt: now.toISOString(),
          },
          {
            id: 'paste-tea',
            title: '冷茶',
            titleZh: '冷茶',
            blurb: '',
            lines: [
              { type: 'speech', speaker: '春', text: 'お茶が冷めた。' },
              { type: 'speech', speaker: '透', text: 'もう一杯、淹れよう。' },
            ],
            sourceText: '春：お茶が冷めた。\n透：もう一杯、淹れよう。',
            createdAt: now.toISOString(),
          },
        ],
        prefs: defaultPrefs(),
        knownWords: [],
      },
      now,
    )
    const parsed = parseBackup(JSON.stringify(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const merged = mergeBackup({ decks: [deck], cards: [], scripts: [], prefs: defaultPrefs(), knownWords: [] }, parsed.backup)
    expect(merged.scripts.map((item) => item.title)).toEqual(['雨停了', '冷茶'])
    expect(merged.scripts[0]?.sourceText).toContain('雨が止んだ')
    expect(merged.scripts[1]?.sourceText).toContain('冷めた')
    expect(merged.cards[0]?.meaning).toBe('一块儿')
    expect(merged.cards[0]?.note).toBe('留在图工室')
    expect(merged.cards[0]?.fsrs.reps).toBe(2)
  })

  it('restores a full library, including a renamed manuscript, bookmarks, known words, and the dictionary', () => {
    const saved = card('窓', deck.id, 4, '留着进度')
    saved.fsrs = { ...saved.fsrs, stability: 12, scheduled_days: 9, due: '2026-06-01T00:00:00.000Z' }
    const file = exportBackup(
      {
        decks: [deck],
        cards: [saved],
        scripts: [
          {
            id: 'paste-rain',
            title: '雨の章',
            titleZh: '雨の章',
            blurb: '',
            lines: [{ type: 'speech', speaker: '小春', text: 'まだ降ってる。' }],
            sourceText: '小春：まだ降ってる。',
            createdAt: now.toISOString(),
          },
        ],
        prefs: defaultPrefs(),
        knownWords: ['空', '空'],
        userDictionary: [{ term: '小春', reading: 'こはる', meaning: '人名', updatedAt: now.toISOString() }],
        marks: { 'paste-rain': { lines: [0], latest: 0 }, ' ': { lines: [2], latest: 2 } },
      },
      now,
    )
    const parsed = parseBackup(JSON.stringify(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.backup.cards[0]?.fsrs).toMatchObject({ reps: 4, stability: 12, due: '2026-06-01T00:00:00.000Z' })
    expect(parsed.backup.marks).toEqual({ 'paste-rain': { lines: [0], latest: 0 } })
    const merged = mergeBackup(
      {
        decks: [deck],
        cards: [],
        scripts: [
          {
            id: 'paste-rain',
            title: '粘贴文本',
            titleZh: '粘贴文本',
            blurb: '',
            lines: [{ type: 'speech', speaker: '小春', text: 'まだ降ってる。' }],
            sourceText: '小春：まだ降ってる。',
            createdAt: now.toISOString(),
          },
        ],
        prefs: defaultPrefs(),
        knownWords: ['窓'],
        userDictionary: [],
        marks: { 'other-script': { lines: [3], latest: 3 } },
      },
      parsed.backup,
    )
    expect(merged.scripts[0]?.title).toBe('雨の章')
    expect(merged.cards[0]?.fsrs.reps).toBe(4)
    expect(merged.knownWords).toEqual(['空', '窓'])
    expect(merged.userDictionary?.map((entry) => entry.term)).toEqual(['小春'])
    expect(merged.marks?.['paste-rain']).toEqual({ lines: [0], latest: 0 })
    expect(merged.marks?.['other-script']).toEqual({ lines: [3], latest: 3 })
    expect(backupReadSummary(parsed.backup)).toBe('已读入：1 张卡 · 1 篇原稿 · 1 处书签 · 1 条熟词 · 1 条词典')
    const oldFile = parseBackup(JSON.stringify({ version: 1, decks: [deck], cards: [], marks: { 'paste-rain': 0 } }))
    expect(oldFile.ok).toBe(true)
    if (!oldFile.ok) return
    expect(oldFile.backup.marks['paste-rain']).toEqual({ lines: [0], latest: 0 })
    const legacy = parseBackup(JSON.stringify({ version: 1, decks: [deck], cards: [] }))
    expect(legacy.ok).toBe(true)
    if (!legacy.ok) return
    expect(legacy.backup.marks).toEqual({})
    expect(legacy.backup.pins).toEqual([])
    expect(legacy.backup.lastSentences).toEqual({})
    expect(legacy.backup.today.reviews).toBe(0)
    expect(legacy.backup.today.added).toBe(0)
    expect(legacy.backup.characterVoices).toEqual({})
    expect(legacy.backup.studyNotes).toEqual({})
    expect(legacy.backup.userDictionary).toEqual([])
    expect(backupReadSummary(legacy.backup)).toBe('已读入备份。')
  })

  it('names an empty file, a non-JSON file, and a file without the library', () => {
    const empty = parseBackup('  ')
    const broken = parseBackup('hello')
    const shape = parseBackup('{"ok":true}')
    expect(empty.ok).toBe(false)
    expect(broken.ok).toBe(false)
    expect(shape.ok).toBe(false)
    if (!empty.ok) expect(empty.message).toBe('没有读到备份。')
    if (!broken.ok) expect(broken.message).toBe('这份备份不是 JSON。')
    if (!shape.ok) expect(shape.message).toBe('这份备份读不出来。')
  })
})

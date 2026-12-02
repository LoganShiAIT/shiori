import { describe, expect, it } from 'vitest'
import { exportBackup, mergeBackup, parseBackup } from './backup.ts'
import { explainLocally } from './explain.ts'
import { defaultDeck, defaultPrefs, memoryStore } from './db.ts'
import { alignFurigana } from './furigana.ts'
import type { AnalyzedToken } from './tokens.ts'
import {
  DICT_EMPTY,
  DICT_STATUS,
  applyUserReadings,
  dictionarySaveLabel,
  entryForToken,
  listedUserDict,
  mergeUserDictionary,
  preferredGloss,
  removeEntry,
  upsertEntry,
  userDictLabel,
  type UserDictEntry,
} from './userDict.ts'

function token(partial: Partial<AnalyzedToken> & Pick<AnalyzedToken, 'surface'>): AnalyzedToken {
  const surface = partial.surface
  const reading = partial.reading ?? 'よみ'
  return {
    surface,
    lemma: partial.lemma ?? surface,
    reading,
    pos: partial.pos ?? '名詞',
    posDetail: partial.posDetail ?? '一般',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: partial.segments ?? alignFurigana(surface, reading),
    clickable: partial.pos !== '記号',
  }
}

const now = new Date('2026-04-02T00:00:00.000Z')
const later = new Date('2026-05-01T00:00:00.000Z')

describe('user dictionary', () => {
  it('adds, updates, and removes a term, and keeps the reading in hiragana', () => {
    const added = upsertEntry([], { term: ' 窓 ', reading: 'マド', meaning: ' 窗 ' }, now)
    expect(added).toEqual([{ term: '窓', reading: 'まど', meaning: '窗', updatedAt: now.toISOString() }])
    const updated = upsertEntry(added, { term: '窓', reading: 'そう', meaning: '自定义窗' }, later)
    expect(updated).toHaveLength(1)
    expect(updated[0]).toMatchObject({ term: '窓', reading: 'そう', meaning: '自定义窗', updatedAt: later.toISOString() })
    expect(removeEntry(updated, '窓')).toEqual([])
    expect(dictionarySaveLabel(false)).toBe('记入词典')
    expect(dictionarySaveLabel(true)).toBe('更新词典')
    expect(userDictLabel(2)).toBe('个人词典（2）')
    expect(DICT_EMPTY).toBe('还没有记入词典的词。')
    expect(DICT_STATUS).toBe('已记入词典')
  })

  it('persists entries in the store', async () => {
    const store = memoryStore()
    await store.saveUserDictionary(upsertEntry([], { term: '小春', reading: 'こはる', meaning: '人名' }, now))
    await store.saveUserDictionary(
      upsertEntry((await store.load()).userDictionary, { term: '透', reading: 'とおる', meaning: '人名' }, later),
    )
    expect((await store.load()).userDictionary.map((entry) => entry.term)).toEqual(['小春', '透'])
    await store.saveUserDictionary(removeEntry((await store.load()).userDictionary, '透'))
    expect((await store.load()).userDictionary.map((entry) => entry.term)).toEqual(['小春'])
  })

  it('uses a custom reading on the surface and leaves locked words and symbols alone', () => {
    const window = token({ surface: '窓', reading: 'まど' })
    const minutes = token({ surface: '十分', reading: 'じゅっぷん' })
    const pair = token({ surface: '二人', lemma: '二人', reading: 'ふたり' })
    const mark = token({ surface: '（', reading: '', pos: '記号', segments: [{ text: '（' }] })
    const eaten = token({
      surface: '食べた',
      lemma: '食べる',
      reading: 'たべた',
      pos: '動詞',
      segments: alignFurigana('食べた', 'たべた'),
    })
    const entries: UserDictEntry[] = [
      { term: '窓', reading: 'そう', meaning: '窗', updatedAt: now.toISOString() },
      { term: '食べる', reading: 'たべる', meaning: '吃', updatedAt: now.toISOString() },
      { term: '（', reading: 'かっこ', meaning: '', updatedAt: now.toISOString() },
    ]
    const next = applyUserReadings([window, minutes, pair, mark, eaten], entries)
    expect(next[0]?.reading).toBe('そう')
    expect(next[0]?.segments).toEqual([{ text: '窓', ruby: 'そう' }])
    expect(next[1]?.reading).toBe('じゅっぷん')
    expect(next[2]?.reading).toBe('ふたり')
    expect(next[3]).toBe(mark)
    expect(next[4]?.reading).toBe('たべた')
    expect(next[4]?.segments).toEqual(alignFurigana('食べた', 'たべた'))
    expect(applyUserReadings([minutes], [])).toEqual([minutes])
  })

  it('prefers the personal gloss, and still falls back when a field is blank', () => {
    const window = { surface: '窓', lemma: '窓', reading: 'まど' }
    const lexicon = { reading: 'まど', meanings: ['窗户'] }
    const custom = preferredGloss(window, lexicon, [
      { term: '窓', reading: 'そう', meaning: '自定义窗', updatedAt: now.toISOString() },
    ])
    expect(custom.reading).toBe('そう')
    expect(custom.meanings).toEqual(['自定义窗'])
    expect(custom.entry?.term).toBe('窓')
    const meaningOnly = preferredGloss(window, lexicon, [
      { term: '窓', reading: '', meaning: '只改释义', updatedAt: now.toISOString() },
    ])
    expect(meaningOnly.reading).toBe('まど')
    expect(meaningOnly.meanings).toEqual(['只改释义'])
    const inflected = { surface: '食べた', lemma: '食べる', reading: 'たべた' }
    expect(entryForToken([{ term: '食べる', reading: 'たべる', meaning: '吃', updatedAt: '' }], inflected)?.meaning).toBe('吃')
    expect(preferredGloss(window, lexicon, []).meanings).toEqual(['窗户'])
    const explained = explainLocally(
      [token({ surface: '窓', reading: 'そう' })],
      0,
      [{ term: '窓', reading: 'そう', meaning: '自定义窗', updatedAt: now.toISOString() }],
    )
    expect(explained).toContain('そう')
    expect(explained).toContain('自定义窗')
    expect(explained).not.toContain('まど')
  })

  it('filters the shelf by term, reading, or meaning', () => {
    const entries = upsertEntry(
      upsertEntry([], { term: '窓', reading: 'そう', meaning: '窗' }, now),
      { term: '小春', reading: 'こはる', meaning: '人名' },
      later,
    )
    expect(listedUserDict(entries, '').map((entry) => entry.term)).toEqual(['小春', '窓'])
    expect(listedUserDict(entries, 'こはる').map((entry) => entry.term)).toEqual(['小春'])
    expect(listedUserDict(entries, '窗').map((entry) => entry.term)).toEqual(['窓'])
    expect(listedUserDict(entries, '没有')).toEqual([])
  })

  it('writes userDictionary and still reads a backup from before that field', () => {
    const deck = defaultDeck(now)
    const local: UserDictEntry = { term: '窓', reading: 'そう', meaning: '自定义窗', updatedAt: later.toISOString() }
    const older: UserDictEntry = { term: '窓', reading: 'まど', meaning: '旧', updatedAt: now.toISOString() }
    const extra: UserDictEntry = { term: '小春', reading: 'こはる', meaning: '人名', updatedAt: now.toISOString() }
    const file = exportBackup(
      {
        decks: [deck],
        cards: [],
        scripts: [],
        prefs: defaultPrefs(),
        knownWords: [],
        userDictionary: [local],
      },
      now,
    )
    expect(file.userDictionary).toEqual([local])
    const legacy = parseBackup(JSON.stringify({ version: 1, decks: [deck], cards: [], knownWords: ['窓'] }))
    expect(legacy.ok).toBe(true)
    if (!legacy.ok) return
    expect(legacy.backup.userDictionary).toEqual([])
    const merged = mergeUserDictionary([local], [older, extra])
    expect(merged).toEqual([extra, local])
    const snapshot = mergeBackup(
      { decks: [deck], cards: [], scripts: [], prefs: defaultPrefs(), knownWords: ['空'], userDictionary: [local] },
      { ...legacy.backup, userDictionary: [older, extra] },
    )
    expect(snapshot.knownWords).toEqual(['空', '窓'])
    expect(snapshot.userDictionary).toEqual([extra, local])
    const kept = mergeBackup(
      { decks: [deck], cards: [], scripts: [], prefs: defaultPrefs(), knownWords: [], userDictionary: [local] },
      { ...legacy.backup, userDictionary: [] },
    )
    expect(kept.userDictionary).toEqual([local])
  })
})

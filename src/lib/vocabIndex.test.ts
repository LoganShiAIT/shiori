import { describe, expect, it } from 'vitest'
import type { AnalyzedToken } from './tokens.ts'
import { memoryStore } from './db.ts'
import { withKnown } from './known.ts'
import {
  indexVocabulary,
  isVocabToken,
  listedVocab,
  unknownCount,
  vocabAddLabel,
  vocabCardDraft,
  vocabEmptyLabel,
  vocabJumpTarget,
  vocabKnownNext,
  vocabTsv,
  vocabViewLabel,
  type VocabToken,
} from './vocabIndex.ts'

function token(partial: Partial<VocabToken> & Pick<VocabToken, 'surface' | 'lemma' | 'pos'>): AnalyzedToken {
  return {
    surface: partial.surface,
    lemma: partial.lemma,
    reading: partial.reading ?? partial.lemma,
    pos: partial.pos,
    posDetail: partial.posDetail ?? '一般',
    conjugatedType: '*',
    conjugatedForm: '*',
    segments: [{ text: partial.surface }],
    clickable: partial.clickable ?? true,
  }
}

describe('manuscript vocabulary', () => {
  const window = token({ surface: '窓', lemma: '窓', pos: '名詞', reading: 'まど' })
  const eaten = token({ surface: '食べた', lemma: '食べる', pos: '動詞', reading: 'たべた' })
  const eat = token({ surface: '食べる', lemma: '食べる', pos: '動詞', reading: 'たべる' })
  const sky = token({ surface: '空', lemma: '空', pos: '名詞', reading: 'そら' })
  const particle = token({ surface: 'は', lemma: 'は', pos: '助詞', reading: 'は' })
  const mark = token({ surface: '。', lemma: '。', pos: '記号', reading: '', clickable: false })
  const auxiliary = token({ surface: 'た', lemma: 'た', pos: '助動詞', reading: 'た' })
  const noise = token({ surface: 'っ', lemma: 'っ', pos: '名詞', reading: 'っ' })

  it('merges dictionary forms, drops particles and kana noise, and sorts by frequency', () => {
    expect(isVocabToken(particle)).toBe(false)
    expect(isVocabToken(mark)).toBe(false)
    expect(isVocabToken(auxiliary)).toBe(false)
    expect(isVocabToken(noise)).toBe(false)
    expect(isVocabToken(window)).toBe(true)
    const rows = indexVocabulary([
      { tokens: [window, particle, eaten, mark, noise] },
      { tokens: [sky, auxiliary, eat, window] },
    ])
    expect(rows.map((row) => [row.lemma, row.count, row.line, row.token])).toEqual([
      ['窓', 2, 0, 0],
      ['食べる', 2, 0, 2],
      ['空', 1, 1, 0],
    ])
    expect(rows.find((row) => row.lemma === '食べる')?.reading).toBe('たべる')
  })

  it('prefers a personal reading and meaning, and follows known and deck state', () => {
    const rows = indexVocabulary([{ tokens: [window, sky] }], {
      deckId: 'shiori',
      cards: [{ deckId: 'shiori', kind: 'word', lemma: '空' }],
      known: new Set(['窓']),
      userDictionary: [{ term: '窓', reading: 'そう', meaning: '自定义窗', updatedAt: '2026-04-02T00:00:00.000Z' }],
    })
    const custom = rows.find((row) => row.lemma === '窓')
    expect(custom).toMatchObject({ reading: 'そう', meaning: '自定义窗', known: true, inDeck: false })
    expect(rows.find((row) => row.lemma === '空')).toMatchObject({ inDeck: true, known: false, meaning: expect.any(String) })
    expect(unknownCount(rows)).toBe(1)
    expect(listedVocab(rows, 'new', '').map((row) => row.lemma)).toEqual(['空'])
    expect(listedVocab(rows, 'all', 'そう').map((row) => row.lemma)).toEqual(['窓'])
    expect(listedVocab(rows, 'all', '自定义').map((row) => row.lemma)).toEqual(['窓'])
  })

  it('marks a word known, adds a card from the first sentence, and jumps back to that token', async () => {
    expect(vocabViewLabel(false, 3)).toBe('生词表（3）')
    expect(vocabViewLabel(true, 3)).toBe('回正文')
    expect(vocabAddLabel(false)).toBe('加卡')
    expect(vocabAddLabel(true)).toBe('已在牌组')
    const rows = indexVocabulary(
      [
        { tokens: [window, particle] },
        { tokens: [window] },
      ],
      {
        deckId: 'shiori',
        userDictionary: [{ term: '窓', reading: 'そう', meaning: '窗', updatedAt: '' }],
      },
    )
    const row = rows[0]!
    expect(vocabJumpTarget(row)).toEqual({ line: 0, token: 0 })
    expect(vocabKnownNext([], row.lemma, true)).toEqual(withKnown([], '窓', true))
    expect(vocabKnownNext(['窓'], '窓', false)).toEqual([])
    const draft = vocabCardDraft({
      row,
      tokens: [window, particle],
      sentence: '窓の外。',
      speaker: '小春',
      scriptTitle: '図工室の窓',
      scriptId: 'art-room',
      deckId: 'shiori',
    })
    expect(draft?.lemma).toBe('窓')
    expect(draft?.reading).toBe('そう')
    expect(draft?.meaning).toBe('窗')
    expect(draft?.sentence).toBe('窓の外。')
    expect(draft?.lineIndex).toBe(0)
    expect(vocabCardDraft({ ...{ row: { ...row, inDeck: true }, tokens: [window], sentence: '窓。', deckId: 'shiori' } })).toBeNull()
    const again = indexVocabulary([{ tokens: [window] }], { deckId: 'shiori', known: new Set(vocabKnownNext([], '窓', true)) })
    expect(again[0]?.known).toBe(true)
    expect(unknownCount(again)).toBe(0)
    expect(vocabEmptyLabel(again, listedVocab(again, 'new', ''), 'new', '')).toBe('这篇的生词都标过了。')
    const sheet = indexVocabulary([{ tokens: [window, sky] }], {
      deckId: 'shiori',
      cards: [{ deckId: 'shiori', kind: 'word', lemma: '空' }],
      known: new Set(['窓']),
    })
    expect(vocabTsv(listedVocab(sheet, 'all', ''))).toBe('词头\t读音\t释义\t本稿次数\t状态\n窓\tまど\t窗\t1\t已熟\n空\tそら\t天空\t1\t已在牌组\n')
    const store = memoryStore()
    await store.saveKnown(vocabKnownNext((await store.load()).knownWords, '窓', true))
    expect((await store.load()).knownWords).toEqual(['窓'])
  })
})

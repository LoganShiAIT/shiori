import { describe, expect, it } from 'vitest'
import { indexVocabulary, type VocabToken } from './vocabIndex.ts'
import {
  cardsForNote,
  masteryCounts,
  masteryLabel,
  studyNoteFilename,
  studyNoteMarkdown,
} from './studyNote.ts'

function word(surface: string, lemma = surface, pos = '名詞'): VocabToken {
  return { surface, lemma, reading: lemma, pos, posDetail: '一般', clickable: true }
}

describe('manuscript mastery', () => {
  it('counts distinct content words, not particles or a repeated lemma', () => {
    const rows = indexVocabulary(
      [
        { tokens: [word('窓', '窓'), word('は', 'は', '助詞'), word('空', '空')] },
        { tokens: [word('食べた', '食べる', '動詞'), word('窓', '窓')] },
        { tokens: [word('食べる', '食べる', '動詞')] },
      ],
      { deckId: 'desk', known: new Set(['食べる']) },
    )
    expect(new Set(rows.map((row) => row.lemma))).toEqual(new Set(['空', '窓', '食べる']))
    expect(masteryCounts(rows)).toEqual({ known: 1, total: 3 })
    expect(masteryLabel(1, 3)).toBe('已熟 1 / 3 词')
    expect(masteryLabel(0, 0)).toBe('已熟 0 / 0 词')
  })
})

describe('study note markdown', () => {
  const words = [
    { lemma: '窓', reading: 'まど', meaning: '窗', count: 2, sentence: '窓の外は、薄い雲。' },
    { lemma: '空', reading: 'そら', meaning: '天空', count: 1, sentence: 'この空の色。' },
  ]

  it('keeps bookmarks, a cached translation, fresh words, and a card note', () => {
    const note = studyNoteMarkdown({
      title: '図工室の窓',
      sentenceCount: 4,
      known: 1,
      total: 3,
      bookmarks: [
        { line: { speaker: '小春', text: 'まだいるの。' }, translation: '还在啊。' },
        { line: { text: '（透は筆を置く。）' } },
      ],
      words,
      cards: [{ lemma: '窓', reading: 'まど', meaning: '窗', note: '纸上的那一扇。' }],
    })
    expect(note.startsWith('# 図工室の窓\n')).toBe(true)
    expect(note).toContain('4 句 · 已熟 1 / 3 词')
    expect(note).toContain('## 书签台词')
    expect(note.indexOf('小春')).toBeLessThan(note.indexOf('（透は筆を置く。）'))
    expect(note).toContain('まだいるの。')
    expect(note).toContain('译文：还在啊。')
    expect(note).toContain('## 本稿生词')
    expect(note).toContain('- 窓（まど）　窗 · ×2')
    expect(note).toContain('  窓の外は、薄い雲。')
    expect(note.indexOf('×2')).toBeLessThan(note.indexOf('×1'))
    expect(note).toContain('## 已制卡片')
    expect(note).toContain('- 窓（まど）　窗')
    expect(note).toContain('  纸上的那一扇。')
    expect(studyNoteFilename('図工室の窓')).toBe('図工室の窓-笔记.md')
    expect(studyNoteFilename(' a/b ')).toBe('a b-笔记.md')
  })

  it('omits the bookmark and card sections when this manuscript has neither', () => {
    const note = studyNoteMarkdown({
      title: '雨',
      sentenceCount: 1,
      known: 0,
      total: 1,
      bookmarks: [],
      words,
      cards: [],
    })
    expect(note).not.toContain('## 书签台词')
    expect(note).not.toContain('## 已制卡片')
    expect(note).toContain('## 本稿生词')
    expect(note).not.toContain('译文：')
  })

  it('omits the word section once every content word is known', () => {
    const note = studyNoteMarkdown({
      title: '雨',
      sentenceCount: 2,
      known: 2,
      total: 2,
      bookmarks: [],
      words: [],
      cards: [],
    })
    expect(note).not.toContain('## 本稿生词')
    expect(note).toContain('2 句 · 已熟 2 / 2 词')
    const withJournal = studyNoteMarkdown({
      title: '雨',
      sentenceCount: 2,
      known: 2,
      total: 2,
      bookmarks: [],
      words: [],
      cards: [],
      journal: '## 本轮难词\n\n- 空（そら）',
    })
    expect(withJournal).toContain('## 本轮难词')
    expect(withJournal).toContain('- 空（そら）')
  })

  it('keeps cards from this manuscript in the open deck, including one that only shares an example', () => {
    const cards = cardsForNote(
      [
        { deckId: 'desk', lemma: '窓', reading: 'まど', meaning: '窗', note: '纸', scriptId: 'art' },
        { deckId: 'other', lemma: '空', reading: 'そら', meaning: '天空', scriptId: 'art' },
        { deckId: 'desk', lemma: '雨', reading: 'あめ', meaning: '雨', scriptTitle: '别处' },
        {
          deckId: 'desk',
          lemma: '色',
          reading: 'いろ',
          meaning: '颜色',
          note: ' 想调的 ',
          examples: [{ scriptId: 'art' }],
        },
      ],
      'desk',
      { id: 'art', title: '図工室の窓' },
    )
    expect(cards.map((card) => card.lemma)).toEqual(['色', '窓'])
    expect(cards[0]?.note).toBe('想调的')
  })
})

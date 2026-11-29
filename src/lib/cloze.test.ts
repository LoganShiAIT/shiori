import { describe, expect, it } from 'vitest'
import { applyCloze, clozeSentenceBreak, clozeSpan, clozeTokenMarks } from './cloze.ts'
import { reviewRuby } from './furiganaMode.ts'
import { balancedPieces, phraseGroups } from './wrap.ts'

const sentence = 'まだいるの。先生は、もう職員室に戻ったよ。'

describe('clozeSpan', () => {
  it('blanks the whole compound when the lemma is only part of it', () => {
    expect(clozeSpan(sentence, { lemma: '職員', surface: '職員' })).toEqual({
      start: sentence.indexOf('職員'),
      end: sentence.indexOf('職員') + '職員室'.length,
    })
    expect(applyCloze(sentence, { lemma: '職員', surface: '職員' })).toBe('まだいるの。先生は、もう——に戻ったよ。')
    expect(applyCloze(sentence, { lemma: '職員', surface: '職員' })).not.toContain('室')
  })

  it('leaves a word that is already its own span', () => {
    expect(applyCloze(sentence, { lemma: '先生', surface: '先生' })).toBe('まだいるの。——は、もう職員室に戻ったよ。')
  })

  it('keeps 。 visible when 雨 is its own first sentence', () => {
    const lead = '雨。バス停の屋根の下で、二人は濡れた傘を畳んでいる。'
    const span = clozeSpan(lead, { lemma: '雨', surface: '雨' })
    expect(applyCloze(lead, { lemma: '雨', surface: '雨' })).toBe('——。バス停の屋根の下で、二人は濡れた傘を畳んでいる。')
    expect(span).toEqual({ start: 0, end: 1 })
    expect(clozeSentenceBreak(lead, span)).toBe(2)
    expect(applyCloze('（雨。バス停の屋根の下で、二人は濡れた傘を畳んでいる。）', { lemma: '雨' })).toBe(
      '（——。バス停の屋根の下で、二人は濡れた傘を畳んでいる。）',
    )
    expect(applyCloze('今日は雨。', { lemma: '雨' })).toBe('今日は——。')
    expect(clozeSentenceBreak('今日は雨。', clozeSpan('今日は雨。', { lemma: '雨' }))).toBeNull()
    expect(applyCloze('雨が降っている。', { lemma: '雨' })).toBe('——が降っている。')
    const surfaces = ['（', '雨', '。', 'バス停', 'の', '屋根', 'の', '下', 'で', '、']
    const marks = clozeTokenMarks(surfaces, clozeSpan(surfaces.join(''), { lemma: '雨', surface: '雨' }))
    expect(marks[surfaces.indexOf('雨')]).toBe('blank')
    expect(marks[surfaces.indexOf('。')]).toBe('text')
    const first = phraseGroups(surfaces)[0]
    const firstText = first?.indexes.map((index) => surfaces[index]).join('')
    expect(firstText).toBe('（雨。')
    expect(firstText?.startsWith('。')).toBe(false)
    const pieces = balancedPieces(applyCloze(lead, { lemma: '雨', surface: '雨' }))
    expect(pieces[0]).toBe('——。')
    expect(pieces.every((piece) => !piece.startsWith('。'))).toBe(true)
    expect(pieces.some((piece) => piece === 'け。' || piece === 'だけ。')).toBe(false)
    const kept = balancedPieces('ずるくなんかない。ただ、透が描きたい空を、私も見てみたいだけ。')
    expect(kept.at(-1)).toBe('私も見てみたいだけ。')
  })

  it('returns null when the word is not in the sentence', () => {
    expect(clozeSpan(sentence, { lemma: '空', surface: '空' })).toBeNull()
  })

  it('blanks the cloze word and leaves the other tokens readable', () => {
    const surfaces = ['ずるく', 'なんか', 'ない', '。', '透', 'が', '描き', 'たい', '空', 'を', '、']
    const at = surfaces.join('').indexOf('空')
    const marks = clozeTokenMarks(surfaces, { start: at, end: at + 1 })
    expect(marks[surfaces.indexOf('空')]).toBe('blank')
    expect(marks[surfaces.indexOf('透')]).toBe('text')
    const saved = new Set(['透'])
    expect(reviewRuby('blank', 'all', '空', saved)).toBe(false)
    expect(reviewRuby('skip', 'all', '空', saved)).toBe(false)
    expect(reviewRuby('text', 'all', '描き', saved)).toBe(true)
    expect(reviewRuby('text', 'off', '描き', saved)).toBe(false)
    expect(reviewRuby('text', 'new', '透', saved)).toBe(false)
    expect(reviewRuby('text', 'new', '描き', saved)).toBe(true)
  })
})

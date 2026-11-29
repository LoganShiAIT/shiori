import { describe, expect, it } from 'vitest'
import { applyCloze, clozeSpan, clozeTokenMarks } from './cloze.ts'
import { reviewRuby } from './furiganaMode.ts'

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

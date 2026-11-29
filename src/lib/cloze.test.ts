import { describe, expect, it } from 'vitest'
import { applyCloze, clozeSpan } from './cloze.ts'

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
})

import { describe, expect, it } from 'vitest'
import { answerMatches, foldJa, jaIncludes } from './jaFold.ts'

describe('japanese folding', () => {
  it('treats width, kana, and long marks as the same writing, and nothing else', () => {
    expect(foldJa('  ソラ　')).toBe('そら')
    expect(foldJa('ｿﾗ')).toBe('そら')
    expect(answerMatches('  ソラ　', ['空', 'そら'])).toBe(true)
    expect(answerMatches('ｓｏｒａ', ['sora'])).toBe(true)
    expect(answerMatches('コーヒー', ['ｺｰﾋｰ'])).toBe(true)
    expect(answerMatches('コーヒー', ['コ〜ヒ〜'])).toBe(true)
    expect(answerMatches('コーヒー', ['コ～ヒー'])).toBe(true)
    expect(answerMatches('まど', ['空', 'そら'])).toBe(false)
    expect(answerMatches('まど', ['まどか'])).toBe(false)
    expect(answerMatches('   ', ['そら'])).toBe(false)
    expect(answerMatches('窗', ['空', 'そら'])).toBe(false)
    expect(jaIncludes('まだいるの。', 'マダ')).toBe(true)
    expect(jaIncludes('空　の色', '空 の')).toBe(true)
    expect(jaIncludes('この空の色', '窓')).toBe(false)
  })
})

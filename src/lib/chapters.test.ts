import { describe, expect, it } from 'vitest'
import { chapterMarks, chapterTitle, chapterTocLabel, isChapterTitle } from './chapters.ts'
import { parseScript } from './parseScript.ts'

describe('chapter titles', () => {
  it('recognizes common headings and leaves a spoken name alone', () => {
    expect(isChapterTitle('第1章 窗边')).toBe(true)
    expect(isChapterTitle('第一話')).toBe(true)
    expect(isChapterTitle('第2幕')).toBe(true)
    expect(isChapterTitle('Chapter 1')).toBe(true)
    expect(isChapterTitle('Scene 2 月台')).toBe(true)
    expect(isChapterTitle('## 雨夜')).toBe(true)
    expect(isChapterTitle('=== 终章 ===')).toBe(true)
    expect(isChapterTitle('【序章】')).toBe(true)
    expect(isChapterTitle('【第一章】')).toBe(true)
    expect(isChapterTitle('【小春】还在吗')).toBe(false)
    expect(isChapterTitle('（放課後。）')).toBe(false)
    expect(chapterTitle('## 雨夜')).toBe('雨夜')
    expect(chapterTitle('=== 终章 ===')).toBe('终章')
  })

  it('lists two or more headings and hides the contents of a short piece', () => {
    const parsed = parseScript(['第1章 窗', '【小春】还在。', '第二章 雨', '透：嗯。', 'Chapter 3', '小春：走吧。'].join('\n'))
    const marks = chapterMarks(parsed)
    expect(marks.map((mark) => mark.title)).toEqual(['第1章 窗', '第二章 雨', 'Chapter 3'])
    expect(parsed.some((line) => line.type === 'speech' && line.speaker === '小春')).toBe(true)
    expect(chapterMarks(parsed.filter((line) => line.type === 'speech'))).toEqual([])
    expect(chapterMarks([{ type: 'prose', text: '第1章' }])).toHaveLength(1)
    expect(chapterTocLabel(3)).toBe('目录 (3)')
  })
})

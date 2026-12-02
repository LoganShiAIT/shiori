import { describe, expect, it } from 'vitest'
import { memoryStore } from './aiExplain.ts'
import { sessionRecapLine } from './study.ts'
import {
  OTHER_NOTE,
  WRITE_NOTE_LABEL,
  WROTE_NOTE_LABEL,
  appendStudyNote,
  hardNoteBlock,
  journalForExport,
  loadStudyNotes,
  mergeStudyNotes,
  noteTarget,
  saveStudyNotes,
} from './studyJournal.ts'

describe('study journal', () => {
  it('appends a recap and the hard words under the manuscript, and keeps strays in 其他', () => {
    const recap = sessionRecapLine({ reviewed: 2, again: 1, hard: 1, good: 0, easy: 0 })
    const art = hardNoteBlock(
      recap,
      [{ id: 'a', lemma: '空', reading: 'そら', surface: '空', sentence: 'この空の色。', scriptId: 'art-room' }],
      false,
    )
    const stray = hardNoteBlock(
      recap,
      [{ id: 'b', lemma: '窓', reading: 'まど', sentence: '', scriptId: '' }],
      true,
    )
    expect(art).toContain('本轮复习 2 张 · 重来 1 · 困难 1 · 一般 0 · 容易 0')
    expect(art).toContain('- 空（そら）')
    expect(art).toContain('  この空の色。')
    expect(stray).toContain(`## ${OTHER_NOTE}`)
    expect(stray).toContain('- 窓（まど）')
    expect(noteTarget({ scriptId: 'art-room' })).toBe('art-room')
    expect(noteTarget({ scriptId: '  ' })).toBe('other')
    const store = memoryStore()
    const saved = saveStudyNotes(store, appendStudyNote(appendStudyNote({}, 'art-room', art), 'other', stray))
    expect(loadStudyNotes(store)).toEqual(saved)
    expect(journalForExport(saved, 'art-room')).toContain('- 空（そら）')
    expect(journalForExport(saved, 'art-room')).toContain(`## ${OTHER_NOTE}`)
    expect(journalForExport(saved, 'train')).not.toContain('- 空（そら）')
    expect(journalForExport(saved, 'train')).toContain('- 窓（まど）')
    const again = mergeStudyNotes(saved, { 'art-room': art, train: '## 本轮难词\n\n下一轮' })
    expect(again['art-room']).toBe(saved['art-room'])
    expect(again.train).toContain('下一轮')
    expect(WRITE_NOTE_LABEL).toBe('写入本稿笔记')
    expect(WROTE_NOTE_LABEL).toBe('已写入')
  })
})
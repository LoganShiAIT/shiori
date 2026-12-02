import { describe, expect, it } from 'vitest'
import { readerHref, readerJumpFor, returnToScriptHref } from './deckActions.ts'
import {
  PASTE_NOTE,
  PASTE_TITLE,
  pasteFailureMessage,
  pasteScriptFrom,
  cardInSource,
  cardSourceTitles,
  manuscriptTitle,
  orderedSourceTitles,
  editingPasteId,
  pasteTabLabel,
  reviewThisScriptHref,
  reviseCardsForScript,
  scriptRemovePrompt,
  sourceTabLabel,
  truncatedTitle,
  restoreReaderPlace,
  exportScriptText,
  nextScriptTitle,
  scriptDisplayTitle,
  scriptHeading,
  scriptTitleFull,
  sourceLine,
  withReaderPlace,
} from './paste.ts'

describe('review sources', () => {
  const samples = [
    { id: 'art-room', title: '図工室の窓' },
    { id: 'last-train', title: '終電のホーム' },
  ]
  const pastes = [
    {
      id: 'paste-1',
      title: '粘贴文本',
      lines: [{ text: '朝の駅で手紙を書いた。' }],
    },
  ]
  const card = {
    scriptId: 'art-room',
    scriptTitle: '図工室の窓',
    examples: [
      { sentence: '職員室。', scriptId: 'art-room', scriptTitle: '図工室の窓' },
      { sentence: '手紙を書いた。', scriptId: 'paste-1', scriptTitle: '朝の駅で手紙を書いた。' },
    ],
  }

  it('keeps sample order, then pastes, and truncates a long title', () => {
    const titles = orderedSourceTitles([card], samples, pastes)
    expect(titles).toEqual(['図工室の窓', '朝の駅で手紙を書いた。'])
    expect(sourceTabLabel('朝の駅で手紙を書いた。')).toBe('朝の駅で手紙を書い…')
    expect(truncatedTitle('朝の駅で手紙を書いた。')).toBe('朝の駅で手紙を書いた。')
    expect(sourceTabLabel('図工室の窓')).toBe('図工室の窓')
    expect(truncatedTitle('図工室の窓')).toBeUndefined()
    expect(reviewThisScriptHref('図工室の窓')).toBe('/review?source=%E5%9B%B3%E5%B7%A5%E5%AE%A4%E3%81%AE%E7%AA%93')
  })

  it('counts a card toward every manuscript its examples come from', () => {
    expect(cardSourceTitles(card, [...samples, ...pastes])).toEqual(['図工室の窓', '朝の駅で手紙を書いた。'])
    expect(cardInSource(card, '図工室の窓', [...samples, ...pastes])).toBe(true)
    expect(cardInSource(card, '朝の駅で手紙を書いた。', [...samples, ...pastes])).toBe(true)
    expect(cardInSource(card, '終電のホーム', [...samples, ...pastes])).toBe(false)
  })

  it('keeps reading-tab order even when cards were saved the other way around', () => {
    const titles = orderedSourceTitles(
      [
        { scriptId: 'paste-1', scriptTitle: '粘贴文本' },
        { scriptId: 'last-train', scriptTitle: '終電のホーム' },
        card,
        { scriptTitle: '导入的句子' },
      ],
      samples,
      pastes,
    )
    expect(titles).toEqual(['図工室の窓', '終電のホーム', '朝の駅で手紙を書いた。', '导入的句子'])
    expect(reviewThisScriptHref('朝の駅で手紙を書いた。')).toBe(
      `/review?source=${encodeURIComponent('朝の駅で手紙を書いた。')}`,
    )
    expect(sourceTabLabel('朝の駅で手紙を書いた。')).not.toBe('朝の駅で手紙を書いた。')
  })
})

describe('pasteScriptFrom', () => {
  const now = new Date('2026-04-01T00:00:00.000Z')

  it('rejects an empty clipboard and text with no Japanese', () => {
    expect(pasteScriptFrom('   ', 'paste-1', now)).toEqual({ ok: false, message: '剪贴板是空的。' })
    expect(pasteScriptFrom('hello', 'paste-1', now)).toEqual({ ok: false, message: '这段里没有可用的日文。' })
    expect(pasteFailureMessage()).toBe('没有读到剪贴板。')
  })

  it('stores a successful paste as 粘贴文本 and confirms it in the manuscript row', () => {
    const result = pasteScriptFrom('春：まだ、雨が降っている。\n透：職員室に戻ったよ。', 'paste-1', now)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.note).toBe(PASTE_NOTE)
    expect(result.note).toBe('已读入')
    expect(result.script.title).toBe(PASTE_TITLE)
    expect(result.script.titleZh).toBe('粘贴文本')
    expect(result.script.lines).toEqual([
      { type: 'speech', speaker: '春', text: 'まだ、雨が降っている。' },
      { type: 'speech', speaker: '透', text: '職員室に戻ったよ。' },
    ])
    expect(scriptHeading(result.script.lines)).toBe('まだ、雨が降っている。')
    expect(pasteTabLabel(result.script)).toBe('まだ、雨が降っている。')
    expect(pasteTabLabel(result.script)).not.toBe(PASTE_TITLE)
  })

  it('shows the paste’s first line as the source, and keeps that full line as the heading', () => {
    const long = '春：朝の駅で、まだ読んでいない手紙を、ゆっくり書いた。'
    const result = pasteScriptFrom(long, 'paste-1', now)
    if (!result.ok) throw new Error('paste failed')
    expect(scriptTitleFull(result.script.lines)).toBe('朝の駅で、まだ読んでいない手紙を、ゆっくり書いた。')
    expect(pasteTabLabel(result.script)).toBe(scriptTitleFull(result.script.lines))
    expect(scriptHeading(result.script.lines).endsWith('…')).toBe(true)
    expect(
      manuscriptTitle({ scriptId: 'paste-1', scriptTitle: '粘贴文本' }, [result.script]),
    ).toBe('朝の駅で、まだ読んでいない手紙を、ゆっくり書いた。')
    expect(sourceLine('朝の駅で手紙を書いた。', '春')).toBe('朝の駅で手紙を書いた。 · 春')
    expect(manuscriptTitle({ scriptId: 'art-room', scriptTitle: '図工室の窓' }, [
      { id: 'art-room', title: '図工室の窓', lines: [{ text: 'まだいるの。' }] },
    ])).toBe('図工室の窓')
  })

  it('restores scroll and the selected word when a manuscript tab is opened again', () => {
    const place = { scroll: 240, selected: { line: 1, token: 2 } }
    const places = withReaderPlace(new Map(), 'paste-1', place)
    expect(restoreReaderPlace(places, 'paste-1')).toEqual(place)
    expect(restoreReaderPlace(places, 'missing')).toEqual({ scroll: 0, selected: null })
  })

  it('keeps a learner-given title so 复习此稿 and 回到此稿 stay on that paste', () => {
    const result = pasteScriptFrom('春：雨が止んだ。\n透：傘を閉じよう。', 'paste-rain', now, '雨停了')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.script.title).toBe('雨停了')
    expect(result.script.titleZh).toBe('雨停了')
    expect(scriptDisplayTitle(result.script)).toBe('雨停了')
    expect(pasteTabLabel(result.script)).toBe('雨停了')
    const card = {
      scriptId: 'paste-rain',
      scriptTitle: '雨が止んだ。',
      sentence: '傘を閉じよう。',
      lemma: '傘',
      surface: '傘',
      lineIndex: 1,
    }
    expect(manuscriptTitle(card, [result.script])).toBe('雨停了')
    expect(cardInSource(card, '雨停了', [result.script])).toBe(true)
    expect(orderedSourceTitles([card], [], [result.script])).toEqual(['雨停了'])
    expect(reviewThisScriptHref('雨停了')).toBe(`/review?source=${encodeURIComponent('雨停了')}`)
    const jump = readerJumpFor(card, [result.script])
    expect(jump).toEqual({ scriptId: 'paste-rain', lineIndex: 1, lemma: '傘' })
    expect(readerHref(jump!)).toContain('script=paste-rain')
    const blank = pasteScriptFrom('春：雨が止んだ。', 'paste-2', now, '   ')
    if (!blank.ok) throw new Error('paste failed')
    expect(blank.script.title).toBe(PASTE_TITLE)
    expect(scriptDisplayTitle(blank.script)).toBe('雨が止んだ。')
  })

  it('keeps two titled pastes apart, including after one manuscript is removed', () => {
    const rain = pasteScriptFrom('春：雨が止んだ。\n透：傘を閉じよう。', 'paste-rain', now, '雨停了')
    const tea = pasteScriptFrom('春：お茶が冷めた。\n透：もう一杯、淹れよう。', 'paste-tea', now, '冷茶')
    if (!rain.ok || !tea.ok) throw new Error('paste failed')
    expect(editingPasteId(true, true, rain.script.id)).toBeUndefined()
    expect(editingPasteId(false, true, rain.script.id)).toBe('paste-rain')
    expect(editingPasteId(false, false, rain.script.id)).toBeUndefined()
    const scripts = [rain.script, tea.script]
    expect(scripts.map((item) => pasteTabLabel(item))).toEqual(['雨停了', '冷茶'])
    const umbrella = {
      scriptId: 'paste-rain',
      scriptTitle: '雨停了',
      sentence: '傘を閉じよう。',
      lemma: '傘',
      surface: '傘',
      lineIndex: 1,
      fsrs: { reps: 4 },
    }
    const cup = {
      scriptId: 'paste-tea',
      scriptTitle: '冷茶',
      sentence: 'お茶が冷めた。',
      lemma: 'お茶',
      surface: 'お茶',
      lineIndex: 0,
    }
    expect(cardInSource(umbrella, '雨停了', scripts)).toBe(true)
    expect(cardInSource(umbrella, '冷茶', scripts)).toBe(false)
    expect(cardInSource(cup, '冷茶', scripts)).toBe(true)
    expect(orderedSourceTitles([umbrella, cup], [], scripts)).toEqual(['雨停了', '冷茶'])
    expect(reviewThisScriptHref('冷茶')).not.toBe(reviewThisScriptHref('雨停了'))
    expect(scriptRemovePrompt('冷茶')).toBe('这会移出这一篇。卡片还在，仍可按「冷茶」复习。')
    const kept = scripts.filter((item) => item.id !== 'paste-tea')
    expect(kept.map((item) => item.title)).toEqual(['雨停了'])
    expect(cardInSource(cup, '冷茶', kept)).toBe(true)
    expect(cardInSource(umbrella, '雨停了', kept)).toBe(true)
    expect(umbrella.fsrs.reps).toBe(4)
    expect(orderedSourceTitles([umbrella, cup], [], kept)).toEqual(['雨停了', '冷茶'])
  })

  it('follows a corrected line and a renamed title without touching the schedule', () => {
    const typed = pasteScriptFrom('春：お茶が冷また。\n透：もう一杯、淹れよう。', 'paste-tea', now, '冷茶')
    const fixed = pasteScriptFrom('春：お茶が冷めた。\n透：もう一杯、淹れよう。', 'paste-tea', now, '冷茶')
    const renamed = pasteScriptFrom('春：お茶が冷めた。\n透：もう一杯、淹れよう。', 'paste-tea', now, '温茶')
    if (!typed.ok || !fixed.ok || !renamed.ok) throw new Error('paste failed')
    const fsrs = { reps: 3 }
    const card = {
      scriptId: 'paste-tea',
      scriptTitle: '冷茶',
      sentence: 'お茶が冷また。',
      sentenceReading: 'おちゃがひやまた',
      speaker: '春',
      lineIndex: 0,
      fsrs,
      examples: [
        {
          sentence: 'お茶が冷また。',
          sentenceReading: 'おちゃがひやまた',
          speaker: '春',
          scriptId: 'paste-tea',
          scriptTitle: '冷茶',
          lineIndex: 0,
        },
      ],
    }
    const other = { scriptId: 'paste-rain', scriptTitle: '雨停了', sentence: '傘を閉じよう。', speaker: '透', fsrs: { reps: 1 } }
    const [revised] = reviseCardsForScript([card], typed.script, fixed.script)
    const [untouched] = reviseCardsForScript([other], typed.script, fixed.script)
    expect(revised?.sentence).toBe('お茶が冷めた。')
    expect(revised?.examples?.[0]?.sentence).toBe('お茶が冷めた。')
    expect(revised?.fsrs).toBe(fsrs)
    expect(untouched).toBe(other)
    const [named] = reviseCardsForScript([revised!], fixed.script, renamed.script)
    expect(named?.sentence).toBe('お茶が冷めた。')
    expect(named?.scriptTitle).toBe('温茶')
    expect(named?.examples?.[0]?.scriptTitle).toBe('温茶')
    expect(named?.fsrs).toBe(fsrs)
    expect(manuscriptTitle(named!, [renamed.script])).toBe('温茶')
    expect(cardInSource(named!, '温茶', [renamed.script])).toBe(true)
    expect(cardInSource(named!, '冷茶', [renamed.script])).toBe(false)
    expect(orderedSourceTitles([named!], [], [renamed.script])).toEqual(['温茶'])
  })

  it('keeps the quoted sentence when 改原文 deletes that line', () => {
    const before = pasteScriptFrom('春：雨が止んだ。\n透：傘を閉じよう。', 'paste-rain', now, '雨停了')
    const after = pasteScriptFrom('春：雨が止んだ。', 'paste-rain', now, '雨停了')
    if (!before.ok || !after.ok) throw new Error('paste failed')
    const fsrs = { reps: 2 }
    const card = {
      scriptId: 'paste-rain',
      scriptTitle: '雨停了',
      sentence: '傘を閉じよう。',
      speaker: '透',
      lemma: '傘',
      surface: '傘',
      lineIndex: 1,
      fsrs,
      examples: [
        {
          sentence: '傘を閉じよう。',
          speaker: '透',
          scriptId: 'paste-rain',
          scriptTitle: '雨停了',
          lineIndex: 1,
        },
      ],
    }
    const [kept] = reviseCardsForScript([card], before.script, after.script)
    expect(kept?.sentence).toBe('傘を閉じよう。')
    expect(kept?.examples?.[0]?.sentence).toBe('傘を閉じよう。')
    expect(kept?.fsrs).toBe(fsrs)
    expect(kept).not.toBeUndefined()
    const jump = readerJumpFor(kept!, [after.script])
    expect(jump).toBeNull()
    expect(returnToScriptHref(kept!, [after.script])).toBe('/?script=paste-rain')
  })

  it('lets 查看原句 return to the pasted script and select the word', () => {
    const result = pasteScriptFrom('春：まだ、雨が降っている。\n透：職員室に戻ったよ。', 'paste-1', now)
    if (!result.ok) throw new Error('paste failed')
    const jump = readerJumpFor(
      {
        scriptId: 'paste-1',
        scriptTitle: '粘贴文本',
        sentence: '職員室に戻ったよ。',
        lemma: '職員',
        surface: '職員',
        lineIndex: 1,
      },
      [result.script],
    )
    expect(jump).toEqual({ scriptId: 'paste-1', lineIndex: 1, lemma: '職員' })
    expect(readerHref(jump!)).toBe('/?script=paste-1&line=1&lemma=%E8%81%B7%E5%93%A1')
  })
})

describe('rename and export a manuscript', () => {
  it('keeps a new title and writes speakers in brackets', async () => {
    const { memoryStore } = await import('./db.ts')
    const made = pasteScriptFrom('小春：先に買っとかなきゃ。\n（雨。）\n透：降ってくるかも。', 'paste-rain', new Date('2026-04-02T00:00:00.000Z'), '截图台词')
    if (!made.ok) throw new Error('paste failed')
    expect(nextScriptTitle('截图台词', '  ')).toBeNull()
    expect(nextScriptTitle('截图台词', '截图台词')).toBe('截图台词')
    expect(nextScriptTitle('截图台词', ' 雨の章 ')).toBe('雨の章')
    const store = memoryStore(false)
    await store.saveScript(made.script)
    const titled = { ...made.script, title: '雨の章', titleZh: '雨の章' }
    await store.saveScript(titled)
    expect((await store.load()).scripts[0]?.title).toBe('雨の章')
    expect(exportScriptText(made.script.lines)).toBe('【小春】先に買っとかなきゃ。\n\n（雨。）\n\n【透】降ってくるかも。\n')
  })
})

import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SOCKET_URL,
  EMPTY_LIVE_FEED,
  LIVE_TITLE,
  appendLiveScript,
  clipboardWatchFailure,
  decodeGameLog,
  fileImportFailure,
  hookPayloadToRaw,
  ingestLiveText,
  isSocketUrl,
  manualLiveMessage,
  parseHookPayload,
  sanitizeHookRepeats,
  socketDataText,
  titleFromFilename,
} from './gameImport.ts'
import { parseScript } from './parseScript.ts'
import { pasteScriptFrom } from './paste.ts'

describe('sanitizeHookRepeats', () => {
  it('collapses a fully doubled line and a repeated chunk', () => {
    expect(sanitizeHookRepeats('ああいいうう')).toBe('あいう')
    expect(sanitizeHookRepeats('こんにちはこんにちは')).toBe('こんにちは')
    expect(sanitizeHookRepeats('ありがとうありがとう')).toBe('ありがとう')
    expect(sanitizeHookRepeats('ああいいううああいいうう')).toBe('あいう')
    expect(sanitizeHookRepeats('こんにちは。こんにちは。')).toBe('こんにちは。')
  })

  it('leaves ordinary doubled kana and normal sentences alone', () => {
    const untouched = [
      'いい',
      'おおきい',
      'ゆっくり',
      'ありがとう',
      'まあまあ',
      'そうそう',
      'よかった',
      'ひっそり',
      'うんうん',
      'ここ',
      '人々',
      '代々木',
      'いい天気だね。',
      'おおきい空。',
      'ゆっくり歩こう。',
      'ありがとう、小春。',
      'ああああああ',
    ]
    for (const word of untouched) expect(sanitizeHookRepeats(word)).toBe(word)
  })
})

describe('ingestLiveText', () => {
  it('drops blank polls and consecutive copies, and keeps a later repeat', () => {
    const first = ingestLiveText(EMPTY_LIVE_FEED, 'こんにちは\nこんにちは\n  \n別の文。\nこんにちは', false)
    expect(first.ignored).toBeNull()
    expect(first.lines.map((line) => line.text)).toEqual(['こんにちは', '別の文。', 'こんにちは'])
    const again = ingestLiveText(first.feed, 'こんにちは\nこんにちは\n  \n別の文。\nこんにちは', false)
    expect(again.lines).toEqual([])
    expect(again.ignored).toBe('repeat')
    expect(manualLiveMessage('repeat')).toBe('这一行已经在了。')
    const blank = ingestLiveText(again.feed, '  \n\t', false)
    expect(blank.lines).toEqual([])
    expect(blank.ignored).toBe('empty')
    expect(blank.feed).toBe(again.feed)
    expect(manualLiveMessage('empty')).toBe('这一行是空的。')
  })

  it('appends only the new tail when the clipboard grows', () => {
    const first = ingestLiveText(EMPTY_LIVE_FEED, '春：こんにちは。', false)
    const grown = ingestLiveText(first.feed, '春：こんにちは。\n透：おかえり。', false)
    expect(grown.lines).toEqual([{ type: 'speech', speaker: '透', text: 'おかえり。' }])
  })

  it('treats the same sentence in another speaker format as a consecutive duplicate', () => {
    const first = ingestLiveText(EMPTY_LIVE_FEED, '小春：こんにちは。', false)
    const second = ingestLiveText(first.feed, '【小春】こんにちは。', false)
    expect(second.lines).toEqual([])
    expect(second.ignored).toBe('repeat')
    const other = ingestLiveText(second.feed, '透：こんにちは。', false)
    expect(other.lines).toEqual([{ type: 'speech', speaker: '透', text: 'こんにちは。' }])
  })

  it('keeps real words when cleanup is on, and can leave the hook text untouched when it is off', () => {
    const raw = 'ああいいうう'
    expect(ingestLiveText(EMPTY_LIVE_FEED, raw, false).lines).toEqual([{ type: 'prose', text: raw }])
    const cleaned = ingestLiveText(EMPTY_LIVE_FEED, raw, true)
    expect(cleaned.lines).toEqual([{ type: 'prose', text: 'あいう' }])
    const sentence = ingestLiveText(EMPTY_LIVE_FEED, '【小春】いい天気だね。おおきい空を、ゆっくり見よう。ありがとう。', true)
    expect(sentence.lines).toEqual([
      { type: 'speech', speaker: '小春', text: 'いい天気だね。おおきい空を、ゆっくり見よう。ありがとう。' },
    ])
    const chunk = ingestLiveText(EMPTY_LIVE_FEED, '【小春】こんにちはこんにちは', true)
    expect(chunk.lines).toEqual([{ type: 'speech', speaker: '小春', text: 'こんにちは' }])
  })

  it('ignores an English poll and a whitespace speaker line', () => {
    const english = ingestLiveText(EMPTY_LIVE_FEED, 'Hello', false)
    expect(english.lines).toEqual([])
    expect(english.ignored).toBe('no-japanese')
    expect(manualLiveMessage('no-japanese')).toBe('这一行里没有日文。')
  })
})

describe('hook payloads', () => {
  it('reads plain text and JSON lines into the same raw script', () => {
    expect(parseHookPayload('まだ、雨。')).toEqual([{ text: 'まだ、雨。' }])
    expect(parseHookPayload('{"text":"まだ、雨。","speaker":"小春"}')).toEqual([
      { text: 'まだ、雨。', speaker: '小春' },
    ])
    expect(parseHookPayload('{"sentence":"窓が白い。"}')).toEqual([{ text: '窓が白い。' }])
    expect(hookPayloadToRaw('{"speaker":"小春","sentence":"まだいる。"}')).toBe('小春：まだいる。')
    expect(hookPayloadToRaw('{"text":"【透】おかえり。","speaker":"小春"}')).toBe('【透】おかえり。')
    expect(hookPayloadToRaw('[{"speaker":"小春","text":"まだいる。"},{"sentence":"窓が白い。"}]')).toBe(
      '小春：まだいる。\n窓が白い。',
    )
    expect(hookPayloadToRaw('{"text":"  "}')).toBeNull()
    expect(hookPayloadToRaw('')).toBeNull()
    expect(hookPayloadToRaw('{"foo":1}')).toBeNull()
    expect(parseHookPayload('{まだ、雨。')).toEqual([{ text: '{まだ、雨。' }])
    expect(DEFAULT_SOCKET_URL).toBe('ws://127.0.0.1:6677')
    expect(isSocketUrl(DEFAULT_SOCKET_URL)).toBe(true)
    expect(isSocketUrl('wss://127.0.0.1:6677/api/ws/text/origin')).toBe(true)
    expect(isSocketUrl('http://127.0.0.1:6677')).toBe(false)
    expect(isSocketUrl('not a url')).toBe(false)
  })

  it('decodes a text frame from an ArrayBuffer', async () => {
    const encoded = new TextEncoder().encode('こんにちは')
    expect(await socketDataText(encoded.buffer)).toBe('こんにちは')
    expect(await socketDataText('まだいる。')).toBe('まだいる。')
  })

  it('feeds a JSON payload through the same dedupe as the clipboard', () => {
    const raw = hookPayloadToRaw('{"text":"こんにちは。","speaker":"小春"}')
    expect(raw).toBe('小春：こんにちは。')
    const first = ingestLiveText(EMPTY_LIVE_FEED, raw ?? '', false)
    const second = ingestLiveText(first.feed, raw ?? '', false)
    expect(first.lines).toEqual([{ type: 'speech', speaker: '小春', text: 'こんにちは。' }])
    expect(second.lines).toEqual([])
    expect(second.ignored).toBe('repeat')
  })
})

describe('game log files', () => {
  const srt = ['1', '00:00:01,000 --> 00:00:04,000', '【小春】まだ、雨が降っている。', '', '2', '00:00:04,500 --> 00:00:08,000', '透「窓の外は、白い。」'].join('\n')

  it('names a file from its basename and stores the dialogue, not the cue sheet', () => {
    expect(titleFromFilename('雨の日.srt')).toBe('雨の日')
    expect(titleFromFilename('C:\\logs\\雨の日.SRT')).toBe('雨の日')
    expect(titleFromFilename('notes.log')).toBe('notes')
    expect(titleFromFilename('.srt')).toBe('游戏台词')
    expect(fileImportFailure('picture.png', srt)).toBe('只读入 .txt、.log、.srt、.vtt、.ass 或 .ssa。')
    expect(fileImportFailure('empty.txt', '   ')).toBe('这份文件是空的。')
    expect(fileImportFailure('english.txt', 'hello')).toBe('这段里没有可用的日文。')
    expect(fileImportFailure('雨の日.srt', srt)).toBeNull()
    const stored = pasteScriptFrom(srt, 'game-1', new Date('2026-04-01T00:00:00.000Z'), '雨の日')
    expect(stored.ok).toBe(true)
    if (!stored.ok) return
    expect(stored.script.title).toBe('雨の日')
    expect(stored.script.sourceText).not.toContain('-->')
    expect(stored.script.lines).toEqual([
      { type: 'speech', speaker: '小春', text: 'まだ、雨が降っている。' },
      { type: 'speech', speaker: '透', text: '窓の外は、白い。' },
    ])
    expect(parseScript(stored.script.sourceText)).toEqual(stored.script.lines)
  })

  it('decodes Shift-JIS and UTF-8 logs', () => {
    const utf8 = new TextEncoder().encode('春：まだ、雨。')
    expect(decodeGameLog(utf8)).toBe('春：まだ、雨。')
    const sjis = new Uint8Array([130, 177, 130, 241, 130, 201, 130, 191, 130, 205])
    expect(decodeGameLog(sjis)).toBe('こんにちは')
  })
})

describe('appendLiveScript', () => {
  const now = new Date('2026-04-01T00:00:00.000Z')

  it('opens a 实时台词 manuscript and appends later lines without a new id', () => {
    const first = ingestLiveText(EMPTY_LIVE_FEED, '【小春】まだいる。', false)
    const opened = appendLiveScript(null, first.lines, 'live-1', now)
    expect(opened?.id).toBe('live-1')
    expect(opened?.title).toBe(LIVE_TITLE)
    expect(opened?.lines).toEqual([{ type: 'speech', speaker: '小春', text: 'まだいる。' }])
    const more = ingestLiveText(first.feed, '透：おかえり。', false)
    const next = appendLiveScript(opened, more.lines, 'live-1', new Date('2026-05-01T00:00:00.000Z'))
    expect(next?.id).toBe('live-1')
    expect(next?.createdAt).toBe(now.toISOString())
    expect(next?.title).toBe(LIVE_TITLE)
    expect(next?.lines.map((line) => line.text)).toEqual(['まだいる。', 'おかえり。'])
    expect(next?.sourceText).toBe('小春：まだいる。\n透：おかえり。')
  })
})

describe('clipboardWatchFailure', () => {
  it('names a missing API, a denial, and any other miss', () => {
    expect(clipboardWatchFailure(new Error('这个浏览器没有把剪贴板交给页面。'))).toBe(
      '这台浏览器读不到剪贴板。可以在下面贴一行。',
    )
    expect(clipboardWatchFailure({ name: 'NotAllowedError' })).toBe('剪贴板没有允许。可以在下面贴一行。')
    expect(clipboardWatchFailure(new Error('nope'))).toBe('没有读到剪贴板。可以在下面贴一行。')
  })
})

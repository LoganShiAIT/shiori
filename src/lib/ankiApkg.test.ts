import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import initSqlJs from 'sql.js/dist/sql-wasm.js'
import { describe, expect, it } from 'vitest'
import {
  APKG_DECK,
  APKG_EMPTY,
  ankiChecksum,
  ankiGuid,
  apkgDeckName,
  buildApkg,
  escapeAnkiHtml,
  type AnkiSql,
  type ApkgCard,
} from './ankiApkg.ts'

const now = new Date('2026-04-01T00:00:00.000Z')

async function sql() {
  const wasm = readFileSync(new URL('../../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url))
  return initSqlJs({ wasmBinary: wasm })
}

function card(partial: Partial<ApkgCard> = {}): ApkgCard {
  return {
    lemma: '雨',
    reading: 'あめ',
    meaning: '雨',
    sentence: 'まだ、雨が降っている。',
    sentenceReading: 'まだ、あめがふっている。',
    speaker: '小春',
    source: '図工室の窓',
    note: '',
    ...partial,
  }
}

describe('apkg fields', () => {
  it('escapes html, names the deck, and keeps a stable guid', async () => {
    expect(APKG_DECK.codePointAt(0)).toBe(0x681e)
    expect(escapeAnkiHtml('雨<test> & "引号"\n下一行')).toBe('雨&lt;test&gt; &amp; &quot;引号&quot;<br>下一行')
    expect(apkgDeckName(['図工室の窓', '図工室の窓'], false)).toBe(APKG_DECK)
    expect(apkgDeckName(['図工室の窓', '図工室の窓'], true)).toBe(`${APKG_DECK}::図工室の窓`)
    expect(apkgDeckName(['図工室の窓', '终电'], true)).toBe(APKG_DECK)
    const guid = await ankiGuid('雨')
    expect(guid).toBe(await ankiGuid('雨'))
    expect(guid).not.toBe(await ankiGuid('窓'))
    expect(await ankiChecksum('雨')).toBe(await ankiChecksum('雨'))
    await expect(buildApkg([], { sql: null as unknown as AnkiSql, now })).resolves.toEqual({
      ok: false,
      message: APKG_EMPTY,
    })
  })
})

describe('buildApkg', () => {
  it('writes a zip Anki can open, with models, decks, notes, and escaped fields', async () => {
    const SQL = await sql()
    const tricky = card({
      lemma: '雨<test>',
      meaning: '一行\n二行 "引号"',
      sentence: '「まだ」&<br>',
      note: '<script>',
      speaker: '小春',
    })
    const result = await buildApkg([tricky, card({ lemma: '窓', reading: 'まど', sentence: '窓の外。', source: '図工室の窓' })], {
      sql: SQL,
      now,
      deckName: `${APKG_DECK}::図工室の窓`,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.count).toBe(2)
    expect(result.bytes.byteLength).toBeGreaterThan(100)
    const files = unzipSync(result.bytes)
    expect(new TextDecoder().decode(files.media)).toBe('{}')
    expect(files['collection.anki2']?.byteLength).toBeGreaterThan(0)
    const db = new SQL.Database(files['collection.anki2'])
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")[0]?.values.map((row) => row[0])
    expect(tables).toEqual(['cards', 'col', 'graves', 'notes', 'revlog'])
    const indexes = db.exec("SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'ix_%' ORDER BY name")[0]?.values.map(
      (row) => row[0],
    )
    expect(indexes).toEqual([
      'ix_cards_nid',
      'ix_cards_sched',
      'ix_cards_usn',
      'ix_notes_csum',
      'ix_notes_usn',
      'ix_revlog_cid',
      'ix_revlog_usn',
    ])
    const col = db.exec('SELECT models, decks FROM col')[0]?.values[0]
    const models = JSON.parse(String(col?.[0])) as Record<string, { css: string; flds: { name: string }[]; tmpls: { qfmt: string; afmt: string }[] }>
    const model = Object.values(models)[0]
    expect(model?.flds.map((field) => field.name)).toEqual(['Word', 'Reading', 'Meaning', 'Sentence', 'Speaker', 'Source', 'Note'])
    expect(model?.css).toContain('#FCFCF3')
    expect(model?.css).toContain('#0B0B0B')
    expect(model?.css).toContain('.nightMode')
    expect(model?.tmpls[0]?.qfmt).toContain('{{Word}}')
    expect(model?.tmpls[0]?.qfmt).toContain('{{Sentence}}')
    expect(model?.tmpls[0]?.afmt).toContain('{{Reading}}')
    expect(model?.tmpls[0]?.afmt).toContain('{{Meaning}}')
    expect(model?.tmpls[0]?.afmt).toContain('{{Speaker}}')
    expect(model?.tmpls[0]?.afmt).toContain('{{Source}}')
    expect(model?.tmpls[0]?.afmt).toContain('{{Note}}')
    const decks = JSON.parse(String(col?.[1])) as Record<string, { name: string }>
    expect(Object.values(decks).some((deck) => deck.name === `${APKG_DECK}::図工室の窓`)).toBe(true)
    const notes = db.exec('SELECT guid, flds, sfld, csum, tags FROM notes ORDER BY id')[0]
    expect(notes?.values).toHaveLength(2)
    const first = notes?.values[0]
    const flds = String(first?.[1])
    expect(flds).toContain('雨&lt;test&gt;')
    expect(flds).toContain('一行<br>二行 &quot;引号&quot;')
    expect(flds).toContain('「まだ」&amp;&lt;br&gt;')
    expect(flds).toContain('&lt;script&gt;')
    expect(flds).not.toContain('<script>')
    expect(String(first?.[2])).toBe('雨<test>')
    expect(Number(first?.[3])).toBe(await ankiChecksum('雨<test>'))
    expect(String(first?.[0])).toBe(await ankiGuid(`${APKG_DECK}::図工室の窓\u00000\u0000雨<test>\u0000「まだ」&<br>\u0000図工室の窓`))
    expect(String(first?.[4])).toBe(' shiori ')
    const cards = db.exec('SELECT nid, did, queue FROM cards ORDER BY id')[0]
    expect(cards?.values).toHaveLength(2)
    expect(cards?.values.every((row) => row[2] === 0)).toBe(true)
    expect(db.exec('SELECT COUNT(*) FROM revlog')[0]?.values[0]?.[0]).toBe(0)
    expect(db.exec('SELECT COUNT(*) FROM graves')[0]?.values[0]?.[0]).toBe(0)
    db.close()
  })
})

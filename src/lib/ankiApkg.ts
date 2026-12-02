import { zipSync } from 'fflate'

interface AnkiDatabase {
  exec(sql: string): unknown
  run(sql: string, params?: Array<string | number | null>): AnkiDatabase
  export(): Uint8Array
  close(): void
}

export interface AnkiSql {
  Database: new (data?: ArrayLike<number> | null) => AnkiDatabase
}

/** U+681E. The Anki deck is named with the same wordmark as the app. */
export const APKG_DECK = '栞 Shiori'
export const APKG_PACKING = '正在打包…'
export const APKG_EMPTY = '这一叠还没有卡片。'

const MODEL_ID = 1_735_689_600_000
const DECK_ID = 1_735_689_600_001
const BASE91 = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,-./:;<=>?@[]^_`{|}~'

const SCHEMA = `
CREATE TABLE col (
  id integer PRIMARY KEY,
  crt integer NOT NULL,
  mod integer NOT NULL,
  scm integer NOT NULL,
  ver integer NOT NULL,
  dty integer NOT NULL,
  usn integer NOT NULL,
  ls integer NOT NULL,
  conf text NOT NULL,
  models text NOT NULL,
  decks text NOT NULL,
  dconf text NOT NULL,
  tags text NOT NULL
);
CREATE TABLE notes (
  id integer PRIMARY KEY,
  guid text NOT NULL,
  mid integer NOT NULL,
  mod integer NOT NULL,
  usn integer NOT NULL,
  tags text NOT NULL,
  flds text NOT NULL,
  sfld text NOT NULL,
  csum integer NOT NULL,
  flags integer NOT NULL,
  data text NOT NULL
);
CREATE TABLE cards (
  id integer PRIMARY KEY,
  nid integer NOT NULL,
  did integer NOT NULL,
  ord integer NOT NULL,
  mod integer NOT NULL,
  usn integer NOT NULL,
  type integer NOT NULL,
  queue integer NOT NULL,
  due integer NOT NULL,
  ivl integer NOT NULL,
  factor integer NOT NULL,
  reps integer NOT NULL,
  lapses integer NOT NULL,
  left integer NOT NULL,
  odue integer NOT NULL,
  odid integer NOT NULL,
  flags integer NOT NULL,
  data text NOT NULL
);
CREATE TABLE revlog (
  id integer PRIMARY KEY,
  cid integer NOT NULL,
  usn integer NOT NULL,
  ease integer NOT NULL,
  ivl integer NOT NULL,
  lastIvl integer NOT NULL,
  factor integer NOT NULL,
  time integer NOT NULL,
  type integer NOT NULL
);
CREATE TABLE graves (
  usn integer NOT NULL,
  oid integer NOT NULL,
  type integer NOT NULL
);
CREATE INDEX ix_notes_usn ON notes (usn);
CREATE INDEX ix_notes_csum ON notes (csum);
CREATE INDEX ix_cards_usn ON cards (usn);
CREATE INDEX ix_cards_nid ON cards (nid);
CREATE INDEX ix_cards_sched ON cards (did, queue, due);
CREATE INDEX ix_revlog_usn ON revlog (usn);
CREATE INDEX ix_revlog_cid ON revlog (cid);
`

const CARD_CSS = `
.card {
  background: #FCFCF3;
  color: #0B0B0B;
  font-family: "Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", serif;
  font-size: 18px;
  line-height: 1.7;
  text-align: left;
  padding: 8px 4px 16px;
}
.word { font-size: 40px; line-height: 1.25; margin: 0; }
.sentence { margin: 18px 0 0; font-size: 18px; }
.sentence .reading, .reading { color: #604D47; font-size: 15px; }
.meaning { margin: 12px 0 0; font-size: 16px; white-space: pre-wrap; }
.meta { margin: 8px 0 0; color: #604D47; font-size: 13px; letter-spacing: 0.04em; }
.note { margin: 12px 0 0; font-size: 15px; }
.rule { border: 0; border-top: 1px solid rgba(11, 11, 11, 0.12); margin: 18px 0; }
.nightMode.card, .nightMode .card { background: #1b1a16; color: #f6f3ea; }
.nightMode .reading, .nightMode .meta, .nightMode .sentence .reading { color: #d2c0b6; }
.nightMode .rule { border-top-color: rgba(246, 243, 234, 0.18); }
`.trim()

const FRONT = `<div class="card">
<div class="word">{{Word}}</div>
<div class="sentence">{{Sentence}}</div>
</div>`

const BACK = `<div class="card">
{{FrontSide}}
<hr class="rule" id="answer">
<div class="reading">{{Reading}}</div>
<div class="meaning">{{Meaning}}</div>
{{#Speaker}}<div class="meta">{{Speaker}}</div>{{/Speaker}}
{{#Source}}<div class="meta">{{Source}}</div>{{/Source}}
{{#Note}}<div class="note">{{Note}}</div>{{/Note}}
</div>`

export type ApkgCard = {
  lemma: string
  reading: string
  meaning: string
  sentence: string
  sentenceReading?: string
  speaker?: string
  source?: string
  note?: string
  suspended?: boolean
}

export type ApkgOk = { ok: true; bytes: Uint8Array; count: number; deckName: string }
export type ApkgResult = ApkgOk | { ok: false; message: string }

export function apkgDeckName(sources: string[], filtered: boolean): string {
  const unique = [...new Set(sources.map((source) => source.trim()).filter(Boolean))]
  if (filtered && unique.length === 1) return `${APKG_DECK}::${unique[0]}`
  return APKG_DECK
}

export function escapeAnkiHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r\n|\n|\r/g, '<br>')
}

export async function ankiChecksum(field: string): Promise<number> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(field))
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return parseInt(hex.slice(0, 8), 16)
}

export async function ankiGuid(seed: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed))
  const bytes = new Uint8Array(digest).slice(0, 8)
  let num = 0n
  for (const byte of bytes) num = (num << 8n) + BigInt(byte)
  return base91(num)
}

function base91(num: bigint): string {
  if (num <= 0n) return BASE91[0] ?? 'a'
  let out = ''
  let rest = num
  while (rest > 0n) {
    const mod = Number(rest % 91n)
    out = `${BASE91[mod] ?? 'a'}${out}`
    rest /= 91n
  }
  return out
}

function sentenceField(card: ApkgCard): string {
  const sentence = escapeAnkiHtml(card.sentence)
  const reading = card.sentenceReading?.trim()
  if (!reading) return sentence
  return `${sentence}<br><span class="reading">${escapeAnkiHtml(reading)}</span>`
}

function noteFields(card: ApkgCard): { flds: string; sfld: string } {
  const word = escapeAnkiHtml(card.lemma)
  const parts = [
    word,
    escapeAnkiHtml(card.reading),
    escapeAnkiHtml(card.meaning),
    sentenceField(card),
    escapeAnkiHtml(card.speaker ?? ''),
    escapeAnkiHtml(card.source ?? ''),
    escapeAnkiHtml(card.note ?? ''),
  ]
  return { flds: parts.join('\u001f'), sfld: card.lemma }
}

function modelJson(nowSeconds: number) {
  const fields = ['Word', 'Reading', 'Meaning', 'Sentence', 'Speaker', 'Source', 'Note']
  return {
    [String(MODEL_ID)]: {
      id: MODEL_ID,
      name: '栞 Shiori',
      type: 0,
      mod: nowSeconds,
      usn: -1,
      sortf: 0,
      did: DECK_ID,
      tmpls: [
        {
          name: 'Card 1',
          ord: 0,
          qfmt: FRONT,
          afmt: BACK,
          bqfmt: '',
          bafmt: '',
          did: null,
          bfont: '',
          bsize: 0,
        },
      ],
      flds: fields.map((name, ord) => ({
        name,
        ord,
        sticky: false,
        rtl: false,
        font: 'Noto Serif JP',
        size: ord === 0 ? 40 : 18,
        media: [],
      })),
      css: CARD_CSS,
      latexPre:
        '\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n',
      latexPost: '\\end{document}',
      latexsvg: false,
      req: [[0, 'any', [0]]],
    },
  }
}

function deckRecord(id: number, name: string, nowSeconds: number) {
  return {
    id,
    mod: nowSeconds,
    name,
    usn: -1,
    lrnToday: [0, 0],
    revToday: [0, 0],
    newToday: [0, 0],
    timeToday: [0, 0],
    collapsed: false,
    browserCollapsed: false,
    desc: '',
    dyn: 0,
    conf: 1,
    extendNew: 10,
    extendRev: 50,
  }
}

function collectionConfig(nowSeconds: number) {
  return {
    nextPos: 1,
    estTimes: true,
    activeDecks: [DECK_ID],
    sortType: 'noteFld',
    timeLim: 0,
    sortBackwards: false,
    addToCur: true,
    curDeck: DECK_ID,
    newSpread: 0,
    dueCounts: true,
    curModel: MODEL_ID,
    collapseTime: 1200,
    creation: nowSeconds,
  }
}

function deckConfig() {
  return {
    1: {
      id: 1,
      mod: 0,
      name: 'Default',
      usn: 0,
      maxTaken: 60,
      autoplay: true,
      timer: 0,
      replayq: true,
      new: { bury: false, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 7], order: 1, perDay: 20 },
      rev: { bury: false, ease4: 1.3, ivlFct: 1, maxIvl: 36500, perDay: 200, hardFactor: 1.2 },
      lapse: { delays: [10], leechAction: 1, leechFails: 8, minInt: 1, mult: 0 },
    },
  }
}

export async function buildApkg(
  cards: ApkgCard[],
  options: { sql: AnkiSql; now?: Date; deckName?: string },
): Promise<ApkgResult> {
  if (cards.length === 0) return { ok: false, message: APKG_EMPTY }
  const now = options.now ?? new Date()
  const deckName = options.deckName?.trim() || APKG_DECK
  const nowSeconds = Math.floor(now.getTime() / 1000)
  const modMs = now.getTime()
  const db = new options.sql.Database()
  try {
    db.exec(SCHEMA)
    db.run('INSERT INTO col VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [
      1,
      nowSeconds,
      modMs,
      modMs,
      11,
      0,
      0,
      0,
      JSON.stringify(collectionConfig(nowSeconds)),
      JSON.stringify(modelJson(nowSeconds)),
      JSON.stringify({
        1: deckRecord(1, 'Default', nowSeconds),
        [String(DECK_ID)]: deckRecord(DECK_ID, deckName, nowSeconds),
      }),
      JSON.stringify(deckConfig()),
      '{}',
    ])
    for (let index = 0; index < cards.length; index += 1) {
      const card = cards[index]
      if (!card) continue
      const noteId = modMs + index
      const cardId = modMs + 1_000_000 + index
      const fields = noteFields(card)
      const guid = await ankiGuid(`${deckName}\u0000${index}\u0000${card.lemma}\u0000${card.sentence}\u0000${card.source ?? ''}`)
      db.run('INSERT INTO notes VALUES (?,?,?,?,?,?,?,?,?,?,?)', [
        noteId,
        guid,
        MODEL_ID,
        nowSeconds,
        -1,
        ' shiori ',
        fields.flds,
        fields.sfld,
        await ankiChecksum(fields.sfld),
        0,
        '',
      ])
      db.run('INSERT INTO cards VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
        cardId,
        noteId,
        DECK_ID,
        0,
        nowSeconds,
        -1,
        0,
        card.suspended ? -1 : 0,
        index + 1,
        0,
        2500,
        0,
        0,
        0,
        0,
        0,
        0,
        '',
      ])
    }
    const sqlite = db.export()
    const bytes = zipSync({
      'collection.anki2': sqlite,
      media: new TextEncoder().encode('{}'),
    })
    return { ok: true, bytes, count: cards.length, deckName }
  } finally {
    db.close()
  }
}

let browserSql: Promise<AnkiSql> | null = null

export function loadBrowserSql(): Promise<AnkiSql> {
  if (!browserSql) {
    browserSql = Promise.all([
      import('sql.js/dist/sql-wasm-browser.js'),
      import('sql.js/dist/sql-wasm-browser.wasm?url'),
    ]).then(([{ default: initSqlJs }, { default: wasmUrl }]) => initSqlJs({ locateFile: () => wasmUrl }))
  }
  return browserSql
}

export async function buildApkgFile(cards: ApkgCard[], deckName: string, now = new Date()): Promise<ApkgResult> {
  const sql = await loadBrowserSql()
  return buildApkg(cards, { sql, now, deckName })
}

export function downloadBytes(filename: string, bytes: Uint8Array): void {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const blob = new Blob([copy], { type: 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}


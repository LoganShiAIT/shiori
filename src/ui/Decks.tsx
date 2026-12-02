import { useEffect, useRef, useState } from 'react'
import { BACKUP_SUCCESS, TSV_SUCCESS, downloadText, parseAnkiTsv, toAnkiTsv } from '../lib/anki.ts'
import { APKG_EMPTY, APKG_PACKING, apkgDeckName, buildApkgFile, downloadBytes, type ApkgCard } from '../lib/ankiApkg.ts'
import { exportBackup, parseBackup } from '../lib/backup.ts'
import { cardRemovePrompt } from '../lib/cards.ts'
import { cardsInView, deckRowFinding, dueReviewHref, dueTodayLabel, reviewHref, searchMissLabel } from '../lib/deckActions.ts'
import { canRemoveDeck, cardMovePrompt, deckPageMode, deckRemovePrompt, moveTargets, showDeckEmptyLine } from '../lib/deckEdit.ts'
import { deckDueLabel, isSchedulableDue } from '../lib/interval.ts'
import type { Deck } from '../lib/db.ts'
import { manuscriptTitle } from '../lib/paste.ts'
import { useLibrary } from '../state/library.tsx'
import { CardEdit } from './CardEdit.tsx'

export function Decks({ go }: { go: (to: string) => void }) {
  const library = useLibrary()
  const [openId, setOpenId] = useState<string | null>(null)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)
  const [rename, setRename] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const tsvRef = useRef<HTMLInputElement>(null)
  const tsvDeckId = useRef<string>('')
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    setNow(new Date())
  }, [library.cards])
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmCardId, setConfirmCardId] = useState<string | null>(null)
  const [confirmMove, setConfirmMove] = useState<{ cardId: string; deckId: string } | null>(null)
  const [apkgNote, setApkgNote] = useState<{ deckId: string; text: string } | null>(null)
  const packing = useRef(false)

  const dueCount = library.cards.filter((card) => isSchedulableDue(card, now)).length

  async function createDeck() {
    const deck = await library.addDeck(name)
    if (!deck) {
      setNotice(name.trim() ? '已经有这个名字' : '先写一个名字')
      return
    }
    setName('')
    setNaming(false)
    setNotice(null)
  }

  async function saveRename(id: string) {
    const ok = await library.renameDeck(id, rename)
    if (!ok) {
      setNotice(rename.trim() ? '已经有这个名字' : '先写一个名字')
      return
    }
    setRenamingId(null)
    setRename('')
    setNotice(null)
  }

  function downloadBackup() {
    const file = exportBackup(
      {
        decks: library.decks,
        cards: library.cards,
        scripts: library.scripts,
        prefs: {
          id: 'main',
          studyMode: library.studyMode,
          furigana: library.furigana,
          lastScriptId: library.lastScriptId,
          sitting: library.sitting,
          chosenDeckId: library.chosenDeckId,
        },
        knownWords: library.knownWords,
      },
      new Date(),
    )
    downloadText(`shiori-backup.json`, JSON.stringify(file, null, 2))
  }

  async function readBackup(file: File | undefined) {
    if (!file) {
      setNotice('没有读到备份。')
      return
    }
    try {
      const text = await file.text()
      const parsed = parseBackup(text)
      if (!parsed.ok) {
        setNotice(parsed.message)
        return
      }
      await library.importBackup(parsed.backup)
      setNotice(BACKUP_SUCCESS)
    } catch {
      setNotice('没有读到备份。')
    }
  }

  function exportDeck(deck: Deck) {
    const rows = cardsInView(library.cards, deck.id, query).map((card) => ({
        lemma: card.lemma,
        reading: card.reading,
        meaning: card.meaning,
        sentence: card.sentence,
        explanation: card.explanation,
        note: card.note,
        source: manuscriptTitle(card, library.scripts),
        deck: deck.name,
        suspended: card.suspended,
      }))
    if (rows.length === 0) return
    downloadText(`shiori-${deck.name}.txt`, toAnkiTsv(rows))
  }

  async function exportApkg(deck: Deck) {
    if (packing.current) return
    const visible = cardsInView(library.cards, deck.id, query)
    if (visible.length === 0) {
      setApkgNote({ deckId: deck.id, text: APKG_EMPTY })
      return
    }
    const sources = visible.map((card) => manuscriptTitle(card, library.scripts))
    const deckName = apkgDeckName(sources, query.trim().length > 0)
    const rows: ApkgCard[] = visible.map((card) => ({
      lemma: card.lemma,
      reading: card.reading,
      meaning: card.meaning,
      sentence: card.sentence,
      sentenceReading: card.sentenceReading,
      speaker: card.speaker,
      source: manuscriptTitle(card, library.scripts),
      note: card.note,
      suspended: card.suspended,
    }))
    packing.current = true
    setApkgNote({ deckId: deck.id, text: APKG_PACKING })
    try {
      const result = await buildApkgFile(rows, deckName)
      if (!result.ok) {
        setApkgNote({ deckId: deck.id, text: result.message })
        return
      }
      downloadBytes('shiori.apkg', result.bytes)
      setApkgNote({ deckId: deck.id, text: `已导出 ${result.count} 张 .apkg` })
    } catch {
      setApkgNote({ deckId: deck.id, text: '没有打出包。' })
    } finally {
      packing.current = false
    }
  }

  async function readTsv(file: File | undefined) {
    const deckId = tsvDeckId.current
    if (!file || !deckId) {
      setNotice('没有读到卡片。')
      return
    }
    try {
      const parsed = parseAnkiTsv(await file.text())
      if (!parsed.ok) {
        setNotice(parsed.message)
        return
      }
      const read = library.importTsv(deckId, parsed.rows)
      setNotice(TSV_SUCCESS(read))
    } catch {
      setNotice('没有读到卡片。')
    }
  }

  if (!library.ready) return <p className="loading">正在打开书签</p>

  const miss = searchMissLabel(query, library.cards)

  return (
    <section className="deck-page">
      <header className="deck-intro">
        <h1 className="deck-title">牌组</h1>
        <p className="deck-count">
          {library.decks.length} 叠 · {library.cards.length} 张
        </p>
        <p className="due-today">
          {dueTodayLabel(dueCount)}
          {dueReviewHref(dueCount) && (
            <button type="button" className="text-btn" onClick={() => go('/review?deck=all')}>
              复习到期
            </button>
          )}
        </p>
        <div className="backup-actions">
          <button type="button" className="text-btn" onClick={downloadBackup}>
            导出备份
          </button>
          <button type="button" className="text-btn" onClick={() => fileRef.current?.click()}>
            读入备份
          </button>
          <input
            ref={fileRef}
            className="file-input"
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              void readBackup(file)
            }}
          />
          <input
            ref={tsvRef}
            className="file-input"
            type="file"
            accept=".txt,.tsv,text/tab-separated-values,text/plain"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              void readTsv(file)
            }}
          />
        </div>
        {notice && <p className="note-line">{notice}</p>}
        {library.cards.length > 0 && (
          <label className="deck-search">
            <span>查找</span>
            <input
              className="quiet-input"
              value={query}
              placeholder="词、读音或释义"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        )}
      </header>

      {deckPageMode(library.cards.length) === 'empty' && (
        <div className="empty-stage left">
          <p className="empty-lead">这一叠是空的。</p>
          <p className="empty-copy">在阅读里点一个词，收进来。</p>
          <button type="button" className="text-btn" onClick={() => go('/')}>
            去阅读
          </button>
        </div>
      )}

      {miss && (
        <div className="empty-stage left">
          <p className="empty-lead">{miss}</p>
        </div>
      )}

      {library.decks.map((deck) => {
        const cards = cardsInView(library.cards, deck.id, query)
        if (query.trim() && cards.length === 0) return null
        const href = reviewHref(deck.id, cards, query)
        const due = cards.filter((card) => isSchedulableDue(card, now)).length
        return (
          <section key={deck.id} className="deck-block">
            <div className="deck-head">
              <div>
                {renamingId === deck.id ? (
                  <form
                    className="inline-form"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void saveRename(deck.id)
                    }}
                  >
                    <input className="quiet-input" value={rename} onChange={(event) => setRename(event.target.value)} />
                    <button type="submit" className="text-btn">
                      保存
                    </button>
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() => {
                        setRenamingId(null)
                        setRename('')
                      }}
                    >
                      取消
                    </button>
                  </form>
                ) : (
                  <h2 className="deck-name">
                    {deck.name}
                    <button
                      type="button"
                      className="text-btn deck-rename"
                      onClick={() => {
                        setRenamingId(deck.id)
                        setRename(deck.name)
                      }}
                    >
                      改名
                    </button>
                  </h2>
                )}
                <p className="deck-meta">
                  {cards.length} 张{due > 0 ? ` · ${due} 张到期` : ''}
                </p>
              </div>
              <div className="deck-tools">
                {cards.length > 0 && (
                  <button type="button" className="text-btn" disabled={!href} onClick={() => href && go(href)}>
                    复习这一叠
                  </button>
                )}
                <button type="button" className="text-btn" onClick={() => exportDeck(deck)}>
                  导出
                </button>
                <button type="button" className="text-btn" onClick={() => void exportApkg(deck)}>
                  导出 Anki (.apkg)
                </button>
                {apkgNote?.deckId === deck.id && <span className="batch-note">{apkgNote.text}</span>}
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    tsvDeckId.current = deck.id
                    tsvRef.current?.click()
                  }}
                >
                  读入 TSV
                </button>
                {canRemoveDeck(library.decks.length) && confirmRemoveId !== deck.id && (
                  <button type="button" className="text-btn" onClick={() => setConfirmRemoveId(deck.id)}>
                    移走
                  </button>
                )}
              </div>
            </div>
            {showDeckEmptyLine(library.cards.length, cards.length) && <p className="note-line deck-empty">还没有卡片。</p>}
            {confirmRemoveId === deck.id && (
              <p className="note-line deck-confirm">
                {deckRemovePrompt(deck.name, library.cards.filter((card) => card.deckId === deck.id).length)}
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    void library.removeDeck(deck.id)
                    setConfirmRemoveId(null)
                  }}
                >
                  移走
                </button>
                <button type="button" className="text-btn" onClick={() => setConfirmRemoveId(null)}>
                  取消
                </button>
              </p>
            )}
            {cards.map((card) => {
              const open = openId === card.id
              const finding = deckRowFinding(card, library.scripts)
              return (
                <div key={card.id} className="row">
                  <button
                    type="button"
                    className="row-main"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : card.id)}
                  >
                    <span className="row-lemma jp" lang="ja">
                      {card.lemma}
                    </span>
                    <span className="row-gloss">
                      <span className="kana" lang="ja">
                        {card.reading}
                      </span>
                      {finding.meaning ? `　${finding.meaning}` : ''}
                    </span>
                    {finding.source && <span className="row-when">{finding.source}</span>}
                  </button>
                  <span className="row-side">
                    <span className="row-when">{deckDueLabel(card, now)}</span>
                    <button type="button" className="text-btn" onClick={() => setEditingId(editingId === card.id ? null : card.id)}>
                      修改
                    </button>
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() => library.setSuspended(card.id, !card.suspended)}
                    >
                      {card.suspended ? '恢复' : '搁置'}
                    </button>
                    {moveTargets(deck.id, library.decks).map((item) =>
                        confirmMove?.cardId === card.id && confirmMove.deckId === item.id ? null : (
                          <button
                            key={item.id}
                            type="button"
                            className="text-btn"
                            onClick={() => {
                              setConfirmCardId(null)
                              setConfirmMove({ cardId: card.id, deckId: item.id })
                            }}
                          >
                            移到「{item.name}」
                          </button>
                        ),
                      )}
                    {confirmCardId !== card.id && (
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          setConfirmMove(null)
                          setConfirmCardId(card.id)
                        }}
                      >
                        移出
                      </button>
                    )}
                  </span>
                  {confirmMove?.cardId === card.id && (
                    <p className="note-line deck-confirm row-extra">
                      {cardMovePrompt(card.lemma, library.decks.find((item) => item.id === confirmMove.deckId)?.name ?? '')}
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          library.moveCard(card.id, confirmMove.deckId)
                          setConfirmMove(null)
                        }}
                      >
                        移到
                      </button>
                      <button type="button" className="text-btn" onClick={() => setConfirmMove(null)}>
                        取消
                      </button>
                    </p>
                  )}
                  {confirmCardId === card.id && (
                    <p className="note-line deck-confirm row-extra">
                      {cardRemovePrompt(card.lemma)}
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          library.removeCard(card.id)
                          setConfirmCardId(null)
                          if (editingId === card.id) setEditingId(null)
                        }}
                      >
                        移出
                      </button>
                      <button type="button" className="text-btn" onClick={() => setConfirmCardId(null)}>
                        取消
                      </button>
                    </p>
                  )}
                  {editingId === card.id && (
                    <div className="row-extra">
                      <CardEdit
                        card={card}
                        onSave={(edits) => {
                          library.updateCard(card.id, edits)
                          setEditingId(null)
                        }}
                        onCancel={() => setEditingId(null)}
                      />
                    </div>
                  )}
                  {open && (
                    <div className="row-extra">
                      <p className="row-sentence jp" lang="ja">
                        {card.sentence}
                      </p>
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        )
      })}

      <div className="new-deck">
        {naming ? (
          <form
            className="inline-form"
            onSubmit={(event) => {
              event.preventDefault()
              void createDeck()
            }}
          >
            <input
              className="quiet-input"
              value={name}
              placeholder="这一叠的名字"
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
            <button type="submit" className="text-btn">
              保存
            </button>
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setNaming(false)
                setName('')
              }}
            >
              取消
            </button>
          </form>
        ) : (
          <button type="button" className="text-btn" onClick={() => setNaming(true)}>
            新的一叠
          </button>
        )}
      </div>

    </section>
  )
}

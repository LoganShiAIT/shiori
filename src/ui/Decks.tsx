import { useEffect, useRef, useState } from 'react'
import { TSV_SUCCESS, downloadText, parseAnkiTsv, toAnkiTsv } from '../lib/anki.ts'
import { APKG_EMPTY, APKG_PACKING, apkgDeckName, buildApkgFile, downloadBytes, type ApkgCard } from '../lib/ankiApkg.ts'
import { backupReadSummary, exportBackup, parseBackup } from '../lib/backup.ts'
import { loadToday, todayLine } from '../lib/today.ts'
import { loadCharacterVoices, mergeCharacterVoices, saveCharacterVoices } from '../lib/characterVoices.ts'
import { loadStudyNotes, mergeStudyNotes, saveStudyNotes } from '../lib/studyJournal.ts'
import { cardRemovePrompt } from '../lib/cards.ts'
import { deckRowFinding, dueReviewHref, dueTodayLabel, reviewHref } from '../lib/deckActions.ts'
import {
  DECK_STATUSES,
  DECK_STATUS_LABEL,
  KNOWN_EMPTY,
  cardsInDeckView,
  DECK_SORT_LABEL,
  DECK_SORTS,
  sortDeckCards,
  type DeckSort,
  deckCountLine,
  deckSourceNames,
  masteredCardCount,
  knownWordsLabel,
  listedKnown,
  type DeckStatus,
} from '../lib/deckFilter.ts'
import { canRemoveDeck, cardMovePrompt, deckPageMode, deckRemovePrompt, moveTargets, showDeckEmptyLine } from '../lib/deckEdit.ts'
import { deckDueLabel, isSchedulableDue } from '../lib/interval.ts'
import type { Deck } from '../lib/db.ts'
import { manuscriptTitle } from '../lib/paste.ts'
import { loadMarks, mergeMarks, saveMarks } from '../lib/reading.ts'
import {
  loadLastSentences,
  loadPins,
  mergeLastSentences,
  mergePins,
  saveLastSentences,
  savePins,
} from '../lib/manuscriptPlace.ts'
import { browserPrefStore } from '../lib/reviewPrefs.ts'
import { DICT_EMPTY, DICT_REMOVE, dictImportNote, listedUserDict, mergeDictRows, parseDictTsv, userDictLabel, userDictTsv } from '../lib/userDict.ts'
import { batchLabel, batchRemoveConfirm, pruneBatch, withBatchId } from '../lib/deckBatch.ts'
import { DUPLICATE_MERGED, DUPLICATE_MERGE, duplicateGroups, duplicateLabel, mergePlan } from '../lib/duplicates.ts'
import { useLibrary } from '../state/library.tsx'
import { CardEdit } from './CardEdit.tsx'

export function Decks({ go }: { go: (to: string) => void }) {
  const library = useLibrary()
  const [openId, setOpenId] = useState<string | null>(null)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [dupOnly, setDupOnly] = useState(false)
  const [sort, setSort] = useState<DeckSort>('due')
  const [resetId, setResetId] = useState<string | null>(null)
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
  const [status, setStatus] = useState<DeckStatus>('all')
  const [source, setSource] = useState<string | null>(null)
  const [knownOpen, setKnownOpen] = useState(false)
  const [dictOpen, setDictOpen] = useState(false)
  const [dictNote, setDictNote] = useState<string | null>(null)
  const dictFile = useRef<HTMLInputElement>(null)
  const [batching, setBatching] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [confirmBatch, setConfirmBatch] = useState(false)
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
        userDictionary: library.userDictionary,
        marks: loadMarks(browserPrefStore()),
        pins: loadPins(browserPrefStore()),
        lastSentences: loadLastSentences(browserPrefStore()),
        today: loadToday(browserPrefStore()),
        characterVoices: loadCharacterVoices(browserPrefStore()),
        studyNotes: loadStudyNotes(browserPrefStore()),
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
      saveMarks(browserPrefStore(), mergeMarks(loadMarks(browserPrefStore()), parsed.backup.marks))
      savePins(browserPrefStore(), mergePins(loadPins(browserPrefStore()), parsed.backup.pins))
      saveLastSentences(browserPrefStore(), mergeLastSentences(loadLastSentences(browserPrefStore()), parsed.backup.lastSentences))
      saveCharacterVoices(
        browserPrefStore(),
        mergeCharacterVoices(loadCharacterVoices(browserPrefStore()), parsed.backup.characterVoices),
      )
      saveStudyNotes(browserPrefStore(), mergeStudyNotes(loadStudyNotes(browserPrefStore()), parsed.backup.studyNotes))
      setNotice(backupReadSummary(parsed.backup))
    } catch {
      setNotice('没有读到备份。')
    }
  }

  function viewOf(deckId: string) {
    return sortDeckCards(
      cardsInDeckView(library.cards, deckId, query, status, source, now, (card) => manuscriptTitle(card, library.scripts)),
      sort,
    )
  }

  function groupsOf(deckId: string) {
    return duplicateGroups(library.cards, deckId)
  }

  function mergeGroup(deckId: string, keyId: string) {
    const group = groupsOf(deckId).find((item) => item[0]?.id === keyId)
    if (!group) return
    const plan = mergePlan(group)
    if (!plan) return
    library.updateCard(plan.keepId, { reading: plan.reading, meaning: plan.meaning, note: plan.note })
    for (const id of plan.dropIds) library.removeCard(id)
    setNotice(DUPLICATE_MERGED)
  }

  function exportDeck(deck: Deck) {
    const rows = viewOf(deck.id).map((card) => ({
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
    const visible = viewOf(deck.id)
    if (visible.length === 0) {
      setApkgNote({ deckId: deck.id, text: APKG_EMPTY })
      return
    }
    const sources = visible.map((card) => manuscriptTitle(card, library.scripts))
    const narrowed = Boolean(query.trim() || source || status !== 'all')
    const deckName = apkgDeckName(sources, narrowed)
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

  useEffect(() => {
    if (!batching) return
    const visible = library.decks.flatMap((deck) => viewOf(deck.id).map((card) => card.id))
    setPicked((ids) => {
      const next = pruneBatch(ids, visible)
      return next.length === ids.length && next.every((id, index) => id === ids[index]) ? ids : next
    })
  }, [batching, query, status, source, library.cards, library.decks])

  if (!library.ready) return <p className="loading">正在打开书签</p>

  const dupCount = library.decks.reduce((sum, deck) => sum + groupsOf(deck.id).length, 0)
  const sources = deckSourceNames(library.cards.map((card) => manuscriptTitle(card, library.scripts)))
  const narrowed = Boolean(query.trim() || source || status !== 'all')
  const anyVisible = library.decks.some((deck) => viewOf(deck.id).length > 0)
  const miss = narrowed && library.cards.length > 0 && !anyVisible ? '没有找到。' : null
  const knownList = listedKnown(library.knownWords, query)
  const dictList = listedUserDict(library.userDictionary, query)
  const visibleIds = library.decks.flatMap((deck) => viewOf(deck.id).map((card) => card.id))
  const chosen = pruneBatch(picked, visibleIds)

  function finishBatch() {
    setBatching(false)
    setPicked([])
    setConfirmBatch(false)
  }

  function applyBatchMove(deckId: string) {
    for (const id of chosen) library.moveCard(id, deckId)
    setPicked([])
    setConfirmBatch(false)
  }

  function applyBatchRemove() {
    for (const id of chosen) library.removeCard(id)
    setPicked([])
    setConfirmBatch(false)
  }

  async function readDict(file: File | undefined) {
    if (!file) {
      setDictNote(dictImportNote(0))
      return
    }
    try {
      const merged = mergeDictRows(library.userDictionary, parseDictTsv(await file.text()), new Date())
      library.replaceUserDictionary(merged.entries)
      setDictOpen(true)
      setDictNote(dictImportNote(merged.imported))
    } catch {
      setDictNote(dictImportNote(0))
    }
  }

  function exportDict() {
    downloadText('shiori-dictionary.tsv', userDictTsv(library.userDictionary))
  }

  return (
    <section className="deck-page">
      <header className="deck-intro">
        <h1 className="deck-title">牌组</h1>
        <p className="deck-count">
          {library.decks.length} 叠 · {library.cards.length} 张
        </p>
        <p className="today-line">{todayLine(library.today, new Date())}</p>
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
          <button
            type="button"
            className={batching ? 'text-btn is-active' : 'text-btn'}
            onClick={() => (batching ? finishBatch() : setBatching(true))}
          >
            批量整理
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
          <>
            <label className="deck-search">
              <span>查找</span>
              <input
                className="quiet-input"
                value={query}
                placeholder="词、读音或释义"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="deck-filters">
              <p className="ruby-switch">
                {DECK_STATUSES.map((item, index) => (
                  <span key={item}>
                    {index > 0 && <span className="scope-dot">·</span>}
                    <button
                      type="button"
                      className={status === item ? 'scope-btn is-active' : 'scope-btn'}
                      onClick={() => setStatus(item)}
                    >
                      {DECK_STATUS_LABEL[item]}
                    </button>
                  </span>
                ))}
                {dupCount > 0 && (
                  <>
                    <span className="scope-dot">·</span>
                    <button
                      type="button"
                      className={dupOnly ? 'scope-btn is-active' : 'scope-btn'}
                      onClick={() => setDupOnly((value) => !value)}
                    >
                      {duplicateLabel(dupCount)}
                    </button>
                  </>
                )}
              </p>
              {sources.length >= 2 && (
                <p className="ruby-switch">
                  <button type="button" className={source ? 'scope-btn' : 'scope-btn is-active'} onClick={() => setSource(null)}>
                    全部出处
                  </button>
                  {sources.map((name) => (
                    <span key={name}>
                      <span className="scope-dot">·</span>
                      <button
                        type="button"
                        className={source === name ? 'scope-btn is-active' : 'scope-btn'}
                        onClick={() => setSource(name)}
                      >
                        {name}
                      </button>
                    </span>
                  ))}
                </p>
              )}
              <p className="ruby-switch">
                <span>排序</span>
                {DECK_SORTS.map((item, index) => (
                  <span key={item}>
                    {index > 0 && <span className="scope-dot">·</span>}
                    <button
                      type="button"
                      className={sort === item ? 'scope-btn is-active' : 'scope-btn'}
                      onClick={() => setSort(item)}
                    >
                      {DECK_SORT_LABEL[item]}
                    </button>
                  </span>
                ))}
              </p>
            </div>
          </>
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

      {batching && (
        <div className="batch-bar">
          <p className="ruby-switch">
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setPicked(visibleIds)
                setConfirmBatch(false)
              }}
            >
              全选当前
            </button>
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setPicked([])
                setConfirmBatch(false)
              }}
            >
              清空选择
            </button>
            <button type="button" className="text-btn" onClick={finishBatch}>
              完成
            </button>
          </p>
          {chosen.length > 0 && (
            <p className="batch-ops">
              <span>{batchLabel(chosen.length)}</span>
              {library.decks.length > 1 && (
                <label className="move-to">
                  移至
                  <select
                    className="quiet-select"
                    aria-label="移至牌组"
                    value=""
                    onChange={(event) => {
                      const id = event.target.value
                      if (id) applyBatchMove(id)
                    }}
                  >
                    <option value="">选择</option>
                    {library.decks.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  for (const id of chosen) library.setSuspended(id, true)
                  setConfirmBatch(false)
                }}
              >
                搁置
              </button>
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  for (const id of chosen) library.setSuspended(id, false)
                  setConfirmBatch(false)
                }}
              >
                恢复
              </button>
              {confirmBatch ? (
                <>
                  <button type="button" className="text-btn" onClick={applyBatchRemove}>
                    {batchRemoveConfirm(chosen.length)}
                  </button>
                  <button type="button" className="text-btn" onClick={() => setConfirmBatch(false)}>
                    取消
                  </button>
                </>
              ) : (
                <button type="button" className="text-btn" onClick={() => setConfirmBatch(true)}>
                  移出
                </button>
              )}
            </p>
          )}
        </div>
      )}

      {library.decks.map((deck) => {
        const groups = groupsOf(deck.id)
        const cards = dupOnly
          ? groups.flatMap((group) =>
              group.flatMap((item) => {
                const card = library.cards.find((entry) => entry.id === item.id)
                return card ? [card] : []
              }),
            )
          : viewOf(deck.id)
        if ((dupOnly || narrowed) && cards.length === 0) return null
        const href = reviewHref(deck.id, cards, query, narrowed)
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
                  {deckCountLine(cards.length, due, masteredCardCount(library.cards, deck.id))}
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
              const head = groups.find((group) => group[0]?.id === card.id)
              return (
                <div key={card.id}>
                {dupOnly && head && (
                  <p className="note-line dup-merge">
                    <button type="button" className="text-btn" onClick={() => mergeGroup(deck.id, card.id)}>
                      {DUPLICATE_MERGE}
                    </button>
                  </p>
                )}
                <div className={batching ? 'row is-batch' : 'row'}>
                  {batching && (
                    <input
                      className="row-check"
                      type="checkbox"
                      aria-label={`选择${card.lemma}`}
                      checked={chosen.includes(card.id)}
                      onChange={(event) => {
                        setPicked(withBatchId(chosen, card.id, event.target.checked))
                        setConfirmBatch(false)
                      }}
                    />
                  )}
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
                    {moveTargets(deck.id, library.decks).length > 0 && (
                      <label className="move-to">
                        移至
                        <select
                          className="quiet-select"
                          aria-label={`把${card.lemma}移至`}
                          value=""
                          onChange={(event) => {
                            const id = event.target.value
                            if (!id) return
                            setConfirmCardId(null)
                            setConfirmMove({ cardId: card.id, deckId: id })
                          }}
                        >
                          <option value="">选择</option>
                          {moveTargets(deck.id, library.decks).map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {resetId === card.id ? (
                      <span className="reset-confirm">
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => {
                            library.resetCard(card.id)
                            setResetId(null)
                          }}
                        >
                          确认重置
                        </button>
                        <button type="button" className="text-btn" onClick={() => setResetId(null)}>
                          取消
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          setConfirmCardId(null)
                          setConfirmMove(null)
                          setResetId(card.id)
                        }}
                      >
                        重置进度
                      </button>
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

      <div className="known-shelf">
        <button type="button" className="text-btn" aria-expanded={knownOpen} onClick={() => setKnownOpen((open) => !open)}>
          {knownWordsLabel(library.knownWords.length)}
        </button>
        {knownOpen && knownList.length === 0 && <p className="note-line">{library.knownWords.length === 0 ? KNOWN_EMPTY : '没有找到。'}</p>}
        {knownOpen && knownList.length > 0 && (
          <ul className="known-list">
            {knownList.map((word) => (
              <li key={word}>
                <span className="jp" lang="ja">
                  {word}
                </span>
                <button type="button" className="text-btn" onClick={() => library.setKnown(word, false)}>
                  取消已熟
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="known-shelf">
        <button type="button" className="text-btn" aria-expanded={dictOpen} onClick={() => setDictOpen((open) => !open)}>
          {userDictLabel(library.userDictionary.length)}
        </button>
        {dictOpen && (
          <p className="dict-io">
            <button type="button" className="text-btn" onClick={() => dictFile.current?.click()}>
              导入 TSV
            </button>
            <button type="button" className="text-btn" onClick={exportDict}>
              导出 TSV
            </button>
            {dictNote && <span className="batch-note">{dictNote}</span>}
            <input
              ref={dictFile}
              className="file-input"
              type="file"
              accept=".tsv,.txt,text/tab-separated-values,text/plain"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                void readDict(file)
              }}
            />
          </p>
        )}
        {dictOpen && dictList.length === 0 && (
          <p className="note-line">{library.userDictionary.length === 0 ? DICT_EMPTY : '没有找到。'}</p>
        )}
        {dictOpen && dictList.length > 0 && (
          <ul className="known-list">
            {dictList.map((entry) => (
              <li key={entry.term}>
                <span className="dict-main">
                  <span className="jp" lang="ja">
                    {entry.term}
                  </span>
                  {entry.reading && (
                    <span className="kana" lang="ja">
                      {entry.reading}
                    </span>
                  )}
                  {entry.meaning && <span className="dict-meaning">{entry.meaning}</span>}
                </span>
                <button type="button" className="text-btn" onClick={() => library.removeUserEntry(entry.term)}>
                  {DICT_REMOVE}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

    </section>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { addDeckId, cardMovePrompt, savedDeckAction } from '../lib/deckEdit.ts'
import { SAMPLES, type SampleScript } from '../data/samples.ts'
import {
  draftSentenceCard,
  draftWordCard,
  exampleCountLabel,
  exampleLabel,
  exampleRemovePrompt,
  listedExamples,
  reviewSentence,
  prefillNewWord,
  withFirstExample,
  withNewWordFields,
  type CardEdits,
  type CardExample,
} from '../lib/cards.ts'
import { batchLabel, contentSpots, deckWord, dueHint, glossPrimaryLabel, moveSelection, planBatch, READER_HINT, readerKeyAction, savedLemmas } from '../lib/deckActions.ts'
import { explainLocally, glossLine } from '../lib/explain.ts'
import { FURIGANA_LABEL, FURIGANA_MODES } from '../lib/furiganaMode.ts'
import { prefersReducedMotion, scrollBehavior } from '../lib/motion.ts'
import { headerClearance, selectionScrollY } from '../lib/scroll.ts'
import {
  PASTE_TITLE,
  pasteFailureMessage,
  pasteScriptFrom,
  editingPasteId,
  pasteTabLabel,
  restoreReaderPlace,
  reviewThisScriptHref,
  scriptDisplayTitle,
  scriptRemovePrompt,
  scriptTitleFull,
  sourceTabLabel,
  truncatedTitle,
  withReaderPlace,
  type ReaderPlace,
  type StoredScript,
} from '../lib/paste.ts'
import type { ScriptLine } from '../lib/parseScript.ts'
import { browserClipboard, createExplainer } from '../lib/ports.ts'
import { browserSpeech, haltSpeech, readingSpeech } from '../lib/speech.ts'
import { analyzeLine, posLabel, sentenceReading, type AnalyzedToken } from '../lib/tokens.ts'
import { lookupLex } from '../lib/dictionary.ts'
import { useLibrary } from '../state/library.tsx'
import { CardEdit } from './CardEdit.tsx'
import { PhraseText } from './Phrase.tsx'
import { RubyLine } from './Ruby.tsx'
import { SpeakButton } from './Speak.tsx'
import { useTokenizer } from './useTokenizer.ts'

type SourceId = string

function lineText(line: ScriptLine): string {
  return line.text
}

export function Reader({ go }: { go: (to: string) => void }) {
  const library = useLibrary()
  const { tokenizer, error } = useTokenizer()
  const [source, setSource] = useState<SourceId>(SAMPLES[0]?.id ?? 'paste')
  const [draft, setDraft] = useState('')
  const [draftTitle, setDraftTitle] = useState('')
  const [pasteName, setPasteName] = useState('')
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [pasteNote, setPasteNote] = useState<string | null>(null)
  const [batchNote, setBatchNote] = useState<string | null>(null)
  const [selected, setSelected] = useState<{ line: number; token: number } | null>(null)
  const [jump, setJump] = useState<{ line: number; lemma: string; scriptId: string } | null>(null)
  const [deckId, setDeckId] = useState(library.chosenDeckId)
  const [moveDeckId, setMoveDeckId] = useState<string | null>(null)
  const restoredScript = useRef(false)
  const [explainText, setExplainText] = useState('')
  const [explainLabel, setExplainLabel] = useState<'本地讲解' | '模型讲解'>('本地讲解')
  const [remoteKey, setRemoteKey] = useState('')
  const [editingCard, setEditingCard] = useState(false)
  const [pendingFields, setPendingFields] = useState<CardEdits | null>(null)
  const [dropExample, setDropExample] = useState<number | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const places = useRef(new Map<string, ReaderPlace>())

  const sample: SampleScript | undefined = SAMPLES.find((item) => item.id === source)
  const savedScript: StoredScript | undefined = library.scripts.find((item) => item.id === source)
  const lines = useMemo(() => sample?.lines ?? savedScript?.lines ?? [], [sample, savedScript])
  const showEditor = source === 'paste' || editing

  useEffect(() => {
    if (!savedScript) return
    setPasteName(savedScript.title === PASTE_TITLE ? '' : savedScript.title)
  }, [savedScript])

  const analyzed = useMemo(() => {
    if (!tokenizer) return lines.map(() => [] as AnalyzedToken[])
    return lines.map((line) => analyzeLine((text) => tokenizer.tokenize(text), lineText(line)))
  }, [tokenizer, lines])

  useEffect(() => () => haltSpeech(browserSpeech()), [])

  useEffect(() => {
    const header = document.querySelector('.topbar')
    if (!header) return
    const apply = () => {
      document.documentElement.style.setProperty('--header-clearance', `${headerClearance(header.getBoundingClientRect().height)}px`)
    }
    apply()
    window.addEventListener('resize', apply)
    return () => window.removeEventListener('resize', apply)
  }, [])

  useEffect(() => {
    if (!selected) return
    let cancel = false
    const place = () => {
      if (cancel) return
      const line = document.querySelector(`[data-line="${selected.line}"]`)
      const gloss = document.querySelector('.gloss')
      const header = document.querySelector('.topbar')
      const head = gloss?.querySelector('.headword') ?? gloss?.querySelector('.lemma') ?? gloss
      if (!line || !gloss || !header || !head) return
      const lineRect = line.getBoundingClientRect()
      const glossRect = gloss.getBoundingClientRect()
      if (glossRect.top < lineRect.bottom - 8) return
      const scrollY = window.scrollY
      const box = (node: Element) => {
        const rects = [node.getBoundingClientRect(), ...[...node.querySelectorAll('ruby, rt')].map((child) => child.getBoundingClientRect())]
        return {
          top: scrollY + Math.min(...rects.map((rect) => rect.top)),
          bottom: scrollY + Math.max(...rects.map((rect) => rect.bottom)),
        }
      }
      const lines = [...document.querySelectorAll('[data-line]')].map(box)
      const lineBox = box(line)
      const next = selectionScrollY({
        scrollY,
        viewportHeight: window.innerHeight,
        headerHeight: header.getBoundingClientRect().height,
        lineTop: lineBox.top,
        lineBottom: lineBox.bottom,
        glossTop: scrollY + glossRect.top,
        glossHeadBottom: scrollY + head.getBoundingClientRect().bottom,
        lines,
      })
      if (Math.abs(next - scrollY) < 2) return
      window.scrollTo({ top: next, behavior: 'auto' })
    }
    const frame = window.requestAnimationFrame(place)
    const fonts = document.fonts?.ready.then(place)
    const later = window.setTimeout(place, 80)
    return () => {
      cancel = true
      window.cancelAnimationFrame(frame)
      window.clearTimeout(later)
      void fonts
    }
  }, [selected])

  useEffect(() => {
    if (!jump || jump.scriptId !== source || !tokenizer) return
    const tokens = analyzed[jump.line]
    const tokenIndex = tokens?.findIndex((token) => token.lemma === jump.lemma || token.surface === jump.lemma) ?? -1
    if (tokenIndex >= 0) setSelected({ line: jump.line, token: tokenIndex })
    const line = jump.line
    setJump(null)
    window.requestAnimationFrame(() => {
      const target =
        (tokenIndex >= 0 ? document.querySelector('.token.is-selected') : null) ??
        document.querySelector(`[data-line="${line}"]`)
      target?.scrollIntoView({
        block: 'center',
        behavior: scrollBehavior(prefersReducedMotion()),
      })
    })
  }, [jump, source, analyzed, tokenizer])

  const activeTokens = selected ? analyzed[selected.line] : undefined
  const activeToken = selected && activeTokens ? activeTokens[selected.token] : undefined
  const activeLine = selected ? lines[selected.line] : undefined

  const localExplanation =
    selected && activeTokens && activeToken ? explainLocally(activeTokens, selected.token) : ''

  useEffect(() => {
    if (!selected || !activeToken || !activeLine) return
    const explainer = createExplainer()
    if (explainer.source === 'local') return
    let cancel = false
    const gloss = lookupLex(activeToken.lemma, activeToken.reading, activeToken.pos, activeToken.posDetail)
    void explainer
      .explain({
        sentence: activeLine.text,
        surface: activeToken.surface,
        lemma: activeToken.lemma,
        reading: gloss?.reading || activeToken.reading,
        pos: gloss?.pos || posLabel(activeToken.pos, activeToken.posDetail),
        localText: localExplanation,
      })
      .then((result) => {
        if (cancel || result.source === 'local') return
        setExplainText(result.text)
        setExplainLabel(result.label)
        setRemoteKey(selected ? `${selected.line}:${selected.token}:${activeLine.text}` : '')
      })
    return () => {
      cancel = true
    }
  }, [selected, activeToken, activeLine, localExplanation])

  const activeDeckId = addDeckId(deckId, library.decks)

  useEffect(() => {
    if (!library.ready) return
    setDeckId(library.chosenDeckId)
  }, [library.ready, library.chosenDeckId])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const scriptId = params.get('script')
    const line = Number(params.get('line'))
    const lemma = params.get('lemma')
    const known =
      Boolean(scriptId) &&
      (SAMPLES.some((item) => item.id === scriptId) || library.scripts.some((item) => item.id === scriptId))
    if (scriptId && !library.ready) return
    if (scriptId && known) {
      restoredScript.current = true
      setSource(scriptId)
      if (lemma && Number.isFinite(line)) setJump({ line, lemma, scriptId })
      return
    }
    if (!library.ready || restoredScript.current) return
    restoredScript.current = true
    const last = library.lastScriptId
    if (last && (SAMPLES.some((item) => item.id === last) || library.scripts.some((item) => item.id === last))) {
      setSource(last)
    }
  }, [library.ready, library.lastScriptId, library.scripts])

  function chooseSource(next: SourceId) {
    if (next !== source) {
      places.current = withReaderPlace(places.current, source, { scroll: window.scrollY, selected })
    }
    const place = restoreReaderPlace(places.current, next)
    restoredScript.current = true
    setSource(next)
    setSelected(next === 'paste' ? null : place.selected)
    setNotice(null)
    setEditingCard(false)
    if (next !== source) setPasteNote(null)
    setConfirmRemove(false)
    if (next === 'paste') setEditing(false)
    if (next !== 'paste') {
      setEditing(false)
      library.setLastScriptId(next)
    }
    const top = next === 'paste' ? 0 : place.scroll
    window.requestAnimationFrame(() => {
      window.scrollTo({ top, behavior: scrollBehavior(prefersReducedMotion()) })
    })
  }

  function removePaste(id: string) {
    places.current.delete(id)
    void library.removeScript(id)
    setSource('paste')
    setSelected(null)
    setEditing(false)
    setEditingCard(false)
    if (library.lastScriptId === id) library.setLastScriptId(null)
    setConfirmRemove(false)
  }

  function acceptPaste(text: string, id: string = crypto.randomUUID()) {
    const naming = savedScript && id === savedScript.id ? pasteName : draftTitle
    const result = pasteScriptFrom(text, id, new Date(), naming)
    if (!result.ok) {
      setSource('paste')
      setEditing(false)
      setNotice(result.message)
      setPasteNote(null)
      return
    }
    void library.saveScript(result.script)
    if (!(savedScript && id === savedScript.id)) setDraftTitle('')
    setDraft(result.script.sourceText)
    setEditing(false)
    setSelected(null)
    setNotice(null)
    setPasteNote(result.note)
    setSource(result.script.id)
    library.setLastScriptId(result.script.id)
  }

  async function readClipboard() {
    try {
      const text = await browserClipboard().readText()
      setDraft(text)
      acceptPaste(text)
    } catch {
      setSource('paste')
      setNotice(pasteFailureMessage())
      setPasteNote(null)
    }
  }

  async function addBatch() {
    if (batch.length === 0) return
    let added = 0
    for (const item of batch) {
      const result = await library.addCard(item)
      if (result === 'added') added += 1
    }
    setBatchNote(added > 0 ? `已加入 ${added} 张` : null)
  }

  function currentScriptTitle() {
    if (sample) return sample.title
    if (savedScript) return scriptDisplayTitle(savedScript)
    const named = draftTitle.trim()
    return named && named !== PASTE_TITLE ? named : PASTE_TITLE
  }

  function commitPasteName() {
    if (!savedScript) return
    const named = pasteName.trim()
    const title = named && named !== PASTE_TITLE ? named : PASTE_TITLE
    if (title === savedScript.title) return
    void library.saveScript({ ...savedScript, title, titleZh: title })
  }

  async function save(kind: 'word' | 'sentence', edits?: CardEdits) {
    if (!selected || !activeTokens || !activeLine) return
    const scriptTitle = currentScriptTitle()
    const speaker = activeLine.type === 'speech' ? activeLine.speaker : ''
    const card =
      kind === 'word'
        ? withFirstExample(
            withNewWordFields(
              draftWordCard({
                tokens: activeTokens,
                index: selected.token,
                sentence: activeLine.text,
                speaker,
                scriptTitle,
                scriptId: sample?.id ?? savedScript?.id,
                lineIndex: selected.line,
                deckId: activeDeckId,
              }),
              edits ?? { reading: '', meaning: '', note: '' },
            ),
          )
        : draftSentenceCard({
            tokens: activeTokens,
            sentence: activeLine.text,
            speaker,
            scriptTitle,
            scriptId: sample?.id ?? savedScript?.id,
            lineIndex: selected.line,
            deckId: activeDeckId,
          })
    await library.addCard(card)
    setBatchNote(null)
    setEditingCard(false)
  }

  const entry = activeToken
    ? lookupLex(activeToken.lemma, activeToken.reading, activeToken.pos, activeToken.posDetail)
    : undefined
  const selectionKey = selected && activeLine ? `${selected.line}:${selected.token}:${activeLine.text}` : ''
  const modelNote = explainLabel === '模型讲解' && remoteKey === selectionKey
  const shownLabel = modelNote ? '模型讲解' : '本地讲解'
  const shownText = modelNote ? explainText : localExplanation
  const saved = useMemo(() => savedLemmas(library.cards, activeDeckId), [library.cards, activeDeckId])
  const batch = useMemo(
    () =>
      planBatch(
        lines.map((line, index) => ({
          tokens: analyzed[index] ?? [],
          sentence: line.text,
          speaker: line.type === 'speech' ? line.speaker : '',
          scriptTitle:
            sample?.title ??
            (savedScript
              ? scriptDisplayTitle(savedScript)
              : draftTitle.trim() && draftTitle.trim() !== PASTE_TITLE
                ? draftTitle.trim()
                : PASTE_TITLE),
          scriptId: sample?.id ?? savedScript?.id,
          lineIndex: index,
        })),
        library.cards,
        activeDeckId,
      ),
    [lines, analyzed, library.cards, activeDeckId, sample?.title, sample?.id, savedScript, draftTitle],
  )
  const savedCard = activeToken ? deckWord(library.cards, activeDeckId, activeToken.lemma) : undefined
  const wordSaved = Boolean(savedCard)
  const savedDue = savedCard ? dueHint(savedCard.fsrs.due, new Date()) : null
  const lineExamples = savedCard ? listedExamples(savedCard) : []
  const sentenceLabel = exampleLabel(lineExamples, activeLine?.text ?? '')
  const lineStored = sentenceLabel === '已收入此句'

  function chooseDeck(next: string) {
    const id = addDeckId(next, library.decks)
    if (savedDeckAction(savedCard?.deckId, id) === 'move') {
      setMoveDeckId(id)
      return
    }
    setMoveDeckId(null)
    setDeckId(id)
    library.setChosenDeckId(id)
  }

  function confirmDeckMove() {
    if (!savedCard || !moveDeckId) return
    library.moveCard(savedCard.id, moveDeckId)
    setDeckId(moveDeckId)
    library.setChosenDeckId(moveDeckId)
    setMoveDeckId(null)
  }

  function currentExample(): CardExample | null {
    if (!activeLine || !activeTokens) return null
    return {
      sentence: activeLine.text,
      sentenceReading: sentenceReading(activeTokens),
      speaker: activeLine.type === 'speech' ? activeLine.speaker : '',
      scriptId: sample?.id ?? savedScript?.id,
      scriptTitle: currentScriptTitle(),
      lineIndex: selected?.line,
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const action = readerKeyAction(event.key, wordSaved)
      if (action === 'none') return
      event.preventDefault()
      if (action === 'clear') {
        if (editingCard) setEditingCard(false)
        else setSelected(null)
        return
      }
      if (action === 'add') {
        void save('word', pendingFields ?? undefined)
        return
      }
      const spots = contentSpots(analyzed.map((tokens) => ({ tokens })))
      const next = moveSelection(spots, selected, action === 'next' ? 1 : -1)
      if (next) setSelected(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function collectLine(edits?: CardEdits) {
    const example = currentExample()
    if (!example) return
    if (savedCard) {
      library.addExample(savedCard.id, example)
      return
    }
    await save('word', edits)
  }

  return (
    <div className="reader">
      <div className="manuscript">
        <p className="toc-label">原稿</p>
        <div className="toc-tabs">
          {SAMPLES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={source === item.id ? 'toc-btn is-active' : 'toc-btn'}
              title={truncatedTitle(item.titleZh)}
              onClick={() => chooseSource(item.id)}
            >
              {sourceTabLabel(item.titleZh)}
            </button>
          ))}
          {library.scripts.map((item) => {
            const full = pasteTabLabel(item)
            return (
              <button
                key={item.id}
                type="button"
                className={source === item.id ? 'toc-btn is-active' : 'toc-btn'}
                title={truncatedTitle(full)}
                onClick={() => chooseSource(item.id)}
              >
                {sourceTabLabel(full)}
              </button>
            )
          })}
          <button
            type="button"
            className={source === 'paste' ? 'toc-btn is-active' : 'toc-btn'}
            onClick={() => chooseSource('paste')}
          >
            {PASTE_TITLE}
          </button>
        </div>
        <div className="toc-actions">
          {(sample || savedScript) && (
            <button type="button" className="text-btn" onClick={() => go(reviewThisScriptHref(currentScriptTitle()))}>
              复习此稿
            </button>
          )}
          <button type="button" className="text-btn" disabled={batch.length === 0} onClick={() => void addBatch()}>
            {batchLabel(batch.length, library.decks.find((deck) => deck.id === activeDeckId)?.name ?? '书签')}
          </button>
          {batchNote && <span className="batch-note">{batchNote}</span>}
          <p className="ruby-switch">
            <span>假名</span>
            {FURIGANA_MODES.map((mode, index) => (
              <span key={mode}>
                {index > 0 && <span className="scope-dot">·</span>}
                <button
                  type="button"
                  className={library.furigana === mode ? 'scope-btn is-active' : 'scope-btn'}
                  onClick={() => library.setFurigana(mode)}
                >
                  {FURIGANA_LABEL[mode]}
                </button>
              </span>
            ))}
          </p>
        </div>
        <div className="toc-tools">
          <button type="button" className="text-btn" onClick={() => void readClipboard()}>
            从剪贴板读入
          </button>
          {pasteNote && <span className="batch-note">{pasteNote}</span>}
        </div>
      </div>
      <p className="reader-hint">{READER_HINT}</p>

      <article className="script">
        <header>
          {sample || (savedScript && !showEditor && savedScript.title === PASTE_TITLE && pasteName.trim() === '') ? (
            <h1 className="script-title jp" lang="ja">
              {sample ? sample.title : scriptTitleFull(savedScript?.lines ?? [])}
            </h1>
          ) : (
            <input
              className={
                savedScript && savedScript.title === PASTE_TITLE && pasteName.trim() === ''
                  ? 'script-title script-title-input jp is-untitled'
                  : 'script-title script-title-input jp'
              }
              lang="ja"
              aria-label="篇名"
              placeholder={savedScript ? scriptTitleFull(savedScript.lines) : '篇名'}
              value={savedScript ? pasteName : draftTitle}
              onChange={(event) => (savedScript ? setPasteName(event.target.value) : setDraftTitle(event.target.value))}
              onBlur={() => {
                if (savedScript) commitPasteName()
              }}
            />
          )}
          <p className="script-blurb">{sample ? sample.blurb : (savedScript?.blurb ?? '留在这台浏览器里，不会上传。')}</p>
        </header>

        {showEditor && (
          <div className="paste">
            <textarea
              className="paste-area jp"
              lang="ja"
              value={draft}
              placeholder={'人名用冒号。舞台说明用括号。\n春：まだ、雨が降っている。'}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button
              type="button"
              className="action is-ink"
              onClick={() =>
                acceptPaste(draft, editingPasteId(source === 'paste', editing, savedScript?.id) ?? crypto.randomUUID())
              }
            >
              读这段
            </button>
          </div>
        )}

        {savedScript && !editing && (
          <p className="script-tools">
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setDraft(savedScript.sourceText)
                setEditing(true)
                setNotice(null)
              }}
            >
              改原文
            </button>
            {!confirmRemove && (
              <button type="button" className="text-btn" onClick={() => setConfirmRemove(true)}>
                移出
              </button>
            )}
          </p>
        )}
        {savedScript && !editing && confirmRemove && (
          <p className="note-line deck-confirm">
            {scriptRemovePrompt(scriptDisplayTitle(savedScript))}
            <button type="button" className="text-btn" onClick={() => removePaste(savedScript.id)}>
              移出
            </button>
            <button type="button" className="text-btn" onClick={() => setConfirmRemove(false)}>
              取消
            </button>
          </p>
        )}

        {notice && <p className="note-line">{notice}</p>}

        {!tokenizer && !error && <p className="loading">正在摊开词典</p>}
        {error && <p className="note-line">{error}</p>}

        {tokenizer &&
          !showEditor &&
          lines.map((line, index) => {
            const tokens = analyzed[index] ?? []
            if (line.type === 'direction') {
              return (
                <p key={index} className="direction jp" lang="ja" data-line={index}>
                  <RubyLine
                    tokens={tokens}
                    saved={saved}
                    furigana={library.furigana}
                    selected={selected?.line === index ? selected.token : null}
                    onSelect={(token) => setSelected({ line: index, token })}
                  />
                </p>
              )
            }
            if (line.type === 'speech') {
              return (
                <div key={index} className="utterance" data-line={index}>
                  <div className="speaker kana" lang="ja">
                    {line.speaker}
                  </div>
                  <p className="speech jp" lang="ja">
                    <RubyLine
                      tokens={tokens}
                      saved={saved}
                      furigana={library.furigana}
                      selected={selected?.line === index ? selected.token : null}
                      onSelect={(token) => setSelected({ line: index, token })}
                    />
                  </p>
                </div>
              )
            }
            return (
              <p key={index} className="speech jp" lang="ja" data-line={index}>
                <RubyLine
                  tokens={tokens}
                  saved={saved}
                  furigana={library.furigana}
                  selected={selected?.line === index ? selected.token : null}
                  onSelect={(token) => setSelected({ line: index, token })}
                />
              </p>
            )
          })}
      </article>

      <aside className="gloss-wrap">
        <div className="gloss">
          {activeToken && activeLine ? (
            <>
              <p className="kicker">{shownLabel}</p>
              <div className="headword">
                <h2 className="lemma jp" lang="ja">
                  {activeToken.lemma}
                </h2>
                <SpeakButton text={readingSpeech(activeToken.reading, activeToken.lemma)} label="朗读" />
              </div>
              {entry?.reading && entry.reading !== activeToken.lemma && (
                <p className="reading kana" lang="ja">
                  {entry.reading}
                </p>
              )}
              {!entry && activeToken.reading && activeToken.reading !== activeToken.lemma && (
                <p className="reading kana" lang="ja">
                  {activeToken.reading}
                </p>
              )}
              <p className="pos-line">{entry?.pos || posLabel(activeToken.pos, activeToken.posDetail)}</p>
              {activeToken.surface !== activeToken.lemma && (
                <p className="surface-note">
                  句中写作<span className="jp" lang="ja">「{activeToken.surface}」</span>
                </p>
              )}
              <p className="meaning">{glossLine(activeToken, entry?.meanings)}</p>
              <p className="quote jp" lang="ja">
                <PhraseText text={savedCard && listedExamples(savedCard).length > 1 ? reviewSentence(savedCard) : activeLine.text} />
              </p>
              <SpeakButton
                text={
                  savedCard && listedExamples(savedCard).length > 1
                    ? readingSpeech(
                        listedExamples(savedCard).find((item) => item.sentence === reviewSentence(savedCard))
                          ?.sentenceReading ?? '',
                        reviewSentence(savedCard),
                      )
                    : activeTokens
                      ? sentenceReading(activeTokens)
                      : activeLine.text
                }
                label="读这句"
              />
              {savedCard && listedExamples(savedCard).length > 1 && (
                <div className="example-list">
                  <p className="example-count">{exampleCountLabel(listedExamples(savedCard).length)}</p>
                  {listedExamples(savedCard).map((item, index) => (
                    <div key={item.sentence}>
                    <p className="example-row">
                      <button
                        type="button"
                        className={item.sentence === savedCard.sentence ? 'text-btn is-current' : 'text-btn'}
                        onClick={() => library.selectExample(savedCard.id, index)}
                      >
                        <PhraseText text={item.sentence} />
                      </button>
                      {dropExample !== index && (
                        <button type="button" className="text-btn" onClick={() => setDropExample(index)}>
                          移出此句
                        </button>
                      )}
                    </p>
                    {dropExample === index && (
                      <p className="note-line deck-confirm">
                        {exampleRemovePrompt(listedExamples(savedCard).length)}
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => {
                            library.removeExample(savedCard.id, index)
                            setDropExample(null)
                          }}
                        >
                          移出
                        </button>
                        <button type="button" className="text-btn" onClick={() => setDropExample(null)}>
                          取消
                        </button>
                      </p>
                    )}
                    </div>
                  ))}
                </div>
              )}
              <p className="explain-body">{shownText}</p>
              {!wordSaved && activeToken && (
                <CardEdit
                  key={selectionKey}
                  card={prefillNewWord({
                    tokenReading: activeToken.reading,
                    lexiconReading: entry?.reading,
                    lexiconMeanings: entry?.meanings,
                    localExplanation,
                  })}
                  submitLabel="加入卡片"
                  hideCancel
                  ink
                  onSave={(edits) => void save('word', edits)}
                  onChange={setPendingFields}
                  onCancel={() => undefined}
                  extraLabel={sentenceLabel}
                  onExtra={(edits) => void collectLine(edits)}
                />
              )}
              {wordSaved && (
                <div className="actions">
                  <button type="button" className="action is-ink" disabled>
                    {glossPrimaryLabel(true)}
                  </button>
                  <button type="button" className="action" disabled={lineStored} onClick={() => void collectLine()}>
                    {sentenceLabel}
                  </button>
                </div>
              )}
              {savedDue && <p className="due-hint">{savedDue}</p>}
              {wordSaved && savedCard && editingCard && (
                <CardEdit
                  card={savedCard}
                  onSave={(edits) => {
                    library.updateCard(savedCard.id, edits)
                    setEditingCard(false)
                  }}
                  onCancel={() => setEditingCard(false)}
                />
              )}
              {wordSaved && savedCard && !editingCard && (
                <button type="button" className="text-btn card-edit" onClick={() => setEditingCard(true)}>
                  修改
                </button>
              )}
              {library.decks.length > 1 ? (
                <p className="deck-pick">
                  <span>收入到</span>
                  {library.decks.map((item, index) => (
                    <span key={item.id}>
                      {index > 0 && <span className="scope-dot">·</span>}
                      <button
                        type="button"
                        className={(savedCard?.deckId ?? activeDeckId) === item.id ? 'scope-btn is-active' : 'scope-btn'}
                        onClick={() => chooseDeck(item.id)}
                      >
                        {item.name}
                      </button>
                    </span>
                  ))}
                </p>
              ) : (
                <label className="deck-pick">
                  收入到
                  <select
                    className="quiet-select"
                    value={savedCard?.deckId ?? activeDeckId}
                    onChange={(event) => chooseDeck(event.target.value)}
                  >
                    {library.decks.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {savedCard && moveDeckId && (
                <p className="note-line deck-confirm">
                  {cardMovePrompt(savedCard.lemma, library.decks.find((item) => item.id === moveDeckId)?.name ?? '')}
                  <button type="button" className="text-btn" onClick={confirmDeckMove}>
                    移到
                  </button>
                  <button type="button" className="text-btn" onClick={() => setMoveDeckId(null)}>
                    取消
                  </button>
                </p>
              )}
            </>
          ) : (
            <>
              <p className="kicker">旁注</p>
              <p className="empty-lead">点一个词。</p>
              <p className="empty-note">读音写在这里。还没选的时候，台词自己站着。</p>
            </>
          )}
        </div>
      </aside>

    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_DECK_ID } from '../data/lexicon.ts'
import { SAMPLES, type SampleScript } from '../data/samples.ts'
import { draftSentenceCard, draftWordCard, isSameCard } from '../lib/cards.ts'
import { planBatch, savedLemmas } from '../lib/deckActions.ts'
import { explainLocally, glossLine } from '../lib/explain.ts'
import { parseScript, type ScriptLine } from '../lib/parseScript.ts'
import { browserClipboard, createExplainer, unimplementedOcr } from '../lib/ports.ts'
import { analyzeLine, posLabel, type AnalyzedToken } from '../lib/tokens.ts'
import { lookupLex } from '../lib/dictionary.ts'
import { useLibrary } from '../state/library.tsx'
import { RubyLine } from './Ruby.tsx'
import { useTokenizer } from './useTokenizer.ts'

type SourceId = string

function lineText(line: ScriptLine): string {
  return line.text
}

export function Reader() {
  const library = useLibrary()
  const { tokenizer, error } = useTokenizer()
  const [source, setSource] = useState<SourceId>(SAMPLES[0]?.id ?? 'paste')
  const [draft, setDraft] = useState('')
  const [pasted, setPasted] = useState<ScriptLine[] | null>(null)
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [selected, setSelected] = useState<{ line: number; token: number } | null>(null)
  const [deckId, setDeckId] = useState(DEFAULT_DECK_ID)
  const restoredScript = useRef(false)
  const [explainText, setExplainText] = useState('')
  const [explainLabel, setExplainLabel] = useState<'本地讲解' | '模型讲解'>('本地讲解')
  const [remoteKey, setRemoteKey] = useState('')

  const sample: SampleScript | undefined = SAMPLES.find((item) => item.id === source)
  const lines = useMemo(() => (sample ? sample.lines : (pasted ?? [])), [sample, pasted])
  const showEditor = source === 'paste' && (pasted === null || editing)

  const analyzed = useMemo(() => {
    if (!tokenizer) return lines.map(() => [] as AnalyzedToken[])
    return lines.map((line) => analyzeLine((text) => tokenizer.tokenize(text), lineText(line)))
  }, [tokenizer, lines])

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

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  const activeDeckId = library.decks.some((deck) => deck.id === deckId)
    ? deckId
    : (library.decks[0]?.id ?? deckId)

  useEffect(() => {
    if (!library.ready || restoredScript.current) return
    restoredScript.current = true
    if (library.lastScriptId && SAMPLES.some((item) => item.id === library.lastScriptId)) {
      setSource(library.lastScriptId)
    }
  }, [library.ready, library.lastScriptId])

  function chooseSource(next: SourceId) {
    restoredScript.current = true
    setSource(next)
    setSelected(null)
    setNotice(null)
    if (next !== 'paste') {
      setEditing(false)
      library.setLastScriptId(next)
    }
  }

  function readDraft(text: string) {
    const parsed = parseScript(text)
    if (parsed.length === 0) {
      setNotice('先贴一段日文。')
      return
    }
    setPasted(parsed)
    setEditing(false)
    setSelected(null)
    setNotice(null)
    setSource('paste')
  }

  async function readClipboard() {
    try {
      const text = await browserClipboard().readText()
      setDraft(text)
      readDraft(text)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '没有读到剪贴板。'
      setNotice(message)
    }
  }

  async function readImage(file: File | undefined) {
    if (!file) return
    try {
      await unimplementedOcr().recognize(file)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '图片识别还没有接上。'
      setNotice(message)
    }
  }

  async function addBatch() {
    let added = 0
    for (const item of batch) {
      const result = await library.addCard(item)
      if (result === 'added') added += 1
    }
    setToast(added > 0 ? `已收入 ${added} 张` : '没有新的词')
  }

  async function save(kind: 'word' | 'sentence') {
    if (!selected || !activeTokens || !activeLine) return
    const scriptTitle = sample?.title ?? '粘贴的文本'
    const speaker = activeLine.type === 'speech' ? activeLine.speaker : ''
    const card =
      kind === 'word'
        ? draftWordCard({
            tokens: activeTokens,
            index: selected.token,
            sentence: activeLine.text,
            speaker,
            scriptTitle,
            deckId: activeDeckId,
          })
        : draftSentenceCard({
            tokens: activeTokens,
            sentence: activeLine.text,
            speaker,
            scriptTitle,
            deckId: activeDeckId,
          })
    const result = await library.addCard(card)
    const deckName = library.decks.find((deck) => deck.id === activeDeckId)?.name ?? '书签'
    setToast(result === 'added' ? `已收入「${deckName}」` : `这张已经在「${deckName}」里`)
  }

  const entry = activeToken
    ? lookupLex(activeToken.lemma, activeToken.reading, activeToken.pos, activeToken.posDetail)
    : undefined
  const wordDraft =
    selected && activeTokens && activeLine
      ? {
          deckId: activeDeckId,
          kind: 'word' as const,
          lemma: activeToken?.lemma ?? '',
          sentence: activeLine.text,
        }
      : null
  const sentenceDraft =
    activeLine && wordDraft
      ? { deckId: activeDeckId, kind: 'sentence' as const, lemma: activeLine.text, sentence: activeLine.text }
      : null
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
          scriptTitle: sample?.title ?? '粘贴的文本',
        })),
        library.cards,
        activeDeckId,
      ),
    [lines, analyzed, library.cards, activeDeckId, sample?.title],
  )
  const wordSaved = wordDraft ? library.cards.some((card) => isSameCard(card, wordDraft)) : false
  const sentenceSaved = sentenceDraft ? library.cards.some((card) => isSameCard(card, sentenceDraft)) : false

  return (
    <div className="reader">
      <div className="manuscript">
        <p className="toc-label">原稿</p>
        {SAMPLES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={source === item.id ? 'toc-btn is-active' : 'toc-btn'}
            onClick={() => chooseSource(item.id)}
          >
            {item.titleZh}
          </button>
        ))}
        <button
          type="button"
          className={source === 'paste' ? 'toc-btn is-active' : 'toc-btn'}
          onClick={() => chooseSource('paste')}
        >
          粘贴文本
        </button>
        <button type="button" className="text-btn" disabled={batch.length === 0} onClick={() => void addBatch()}>
          {batch.length > 0 ? `将加入 ${batch.length} 张` : '都已在书签里'}
        </button>
        <div className="toc-tools">
          <button type="button" className="text-btn" onClick={() => void readClipboard()}>
            从剪贴板读入
          </button>
          <label className="text-btn">
            从图片识别
            <input
              className="file-input"
              type="file"
              accept="image/*"
              onChange={(event) => {
                void readImage(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </label>
        </div>
      </div>

      <article className="script">
        <header>
          <h1 className="script-title jp" lang="ja">
            {sample ? sample.title : '貼られた文'}
          </h1>
          <p className="script-blurb">{sample ? sample.blurb : '留在这台浏览器里，不会上传。'}</p>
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
            <button type="button" className="action is-ink" onClick={() => readDraft(draft)}>
              读这段
            </button>
          </div>
        )}

        {source === 'paste' && pasted && !editing && (
          <button type="button" className="text-btn revise" onClick={() => setEditing(true)}>
            改原文
          </button>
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
                <p key={index} className="direction jp" lang="ja">
                  <RubyLine
                    tokens={tokens}
                    saved={saved}
                    selected={selected?.line === index ? selected.token : null}
                    onSelect={(token) => setSelected({ line: index, token })}
                  />
                </p>
              )
            }
            if (line.type === 'speech') {
              return (
                <div key={index} className="utterance">
                  <div className="speaker kana" lang="ja">
                    {line.speaker}
                  </div>
                  <p className="speech jp" lang="ja">
                    <RubyLine
                      tokens={tokens}
                      saved={saved}
                      selected={selected?.line === index ? selected.token : null}
                      onSelect={(token) => setSelected({ line: index, token })}
                    />
                  </p>
                </div>
              )
            }
            return (
              <p key={index} className="speech jp" lang="ja">
                <RubyLine
                  tokens={tokens}
                  saved={saved}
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
              <h2 className="lemma jp" lang="ja">
                {activeToken.lemma}
              </h2>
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
                {activeLine.text}
              </p>
              <p className="explain-body">{shownText}</p>
              <div className="actions">
                <button type="button" className="action is-ink" disabled={wordSaved} onClick={() => void save('word')}>
                  {wordSaved ? '已在牌组' : '加入卡片'}
                </button>
                <button type="button" className="action" disabled={sentenceSaved} onClick={() => void save('sentence')}>
                  {sentenceSaved ? '此句已在' : '收入此句'}
                </button>
              </div>
              <label className="deck-pick">
                收入到
                <select className="quiet-select" value={activeDeckId} onChange={(event) => setDeckId(event.target.value)}>
                  {library.decks.map((deck) => (
                    <option key={deck.id} value={deck.id}>
                      {deck.name}
                    </option>
                  ))}
                </select>
              </label>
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

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}

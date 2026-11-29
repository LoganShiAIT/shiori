import { useEffect, useRef, useState } from 'react'
import type { KnowledgeCard } from '../lib/cards.ts'
import { formatInterval, isDue } from '../lib/interval.ts'
import { GRADE_LABEL, GRADE_ORDER, previewFsrs, type GradeName } from '../lib/schedule.ts'
import { analyzeLine, type AnalyzedToken } from '../lib/tokens.ts'
import { useLibrary } from '../state/library.tsx'
import { RubyLine } from './Ruby.tsx'
import { useTokenizer } from './useTokenizer.ts'
import type { TokenizerLike } from '../lib/browserTokenizer.ts'

type Scope = 'due' | 'all'

function sortCards(cards: KnowledgeCard[]): KnowledgeCard[] {
  return [...cards].sort((a, b) => a.fsrs.due.localeCompare(b.fsrs.due) || a.createdAt.localeCompare(b.createdAt))
}

export function Review({ go }: { go: (to: string) => void }) {
  const library = useLibrary()
  const { tokenizer } = useTokenizer()
  const [scope, setScope] = useState<Scope>('due')
  const [deckId, setDeckId] = useState(() => new URLSearchParams(window.location.search).get('deck') || 'all')
  const [revealed, setRevealed] = useState(false)
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState(0)
  const [sessionTotal, setSessionTotal] = useState(0)
  const [anchor, setAnchor] = useState(() => Date.now())
  const cardsRef = useRef(library.cards)

  useEffect(() => {
    cardsRef.current = library.cards
  }, [library.cards])

  const pool = library.cards.filter((card) => deckId === 'all' || card.deckId === deckId)
  const sessionKey = `${scope}:${deckId}:${library.ready}`

  useEffect(() => {
    if (!library.ready || deckId === 'all') return
    if (!library.decks.some((deck) => deck.id === deckId)) setDeckId('all')
  }, [deckId, library.decks, library.ready])

  useEffect(() => {
    const stamp = new Date()
    const rows = cardsRef.current.filter((card) => deckId === 'all' || card.deckId === deckId)
    const dueNow = rows.filter((card) => isDue(card.fsrs.due, stamp)).length
    setAnchor(stamp.getTime())
    setSessionTotal(scope === 'due' ? dueNow : rows.length)
    setSeen(0)
    setIndex(0)
    setRevealed(false)
  }, [sessionKey, deckId, scope])

  const now = new Date(anchor)
  const queue = sortCards(scope === 'due' ? pool.filter((card) => isDue(card.fsrs.due, now)) : pool)
  const current = scope === 'due' ? queue[0] : queue[index]

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (!current) return
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        if (!revealed) setRevealed(true)
        return
      }
      if (!revealed) return
      const grades: Record<string, GradeName> = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' }
      const grade = grades[event.key]
      if (!grade) return
      event.preventDefault()
      commit(grade)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function commit(grade: GradeName) {
    if (!current) return
    library.grade(current.id, grade)
    setRevealed(false)
    setSeen((value) => value + 1)
    if (scope === 'all') setIndex((value) => value + 1)
  }

  function openAll() {
    setScope('all')
  }

  const deckName =
    deckId === 'all' ? (library.decks.length === 1 ? library.decks[0]?.name : '') : (library.decks.find((deck) => deck.id === deckId)?.name ?? '')
  const total = sessionTotal || (scope === 'due' ? queue.length + seen : pool.length)
  const position = !current ? total : scope === 'due' ? Math.min(seen + 1, total) : Math.min(index + 1, queue.length)
  const progress = total > 0 ? Math.max(0, Math.min(100, (position / total) * 100)) : 0

  if (!library.ready) {
    return <p className="loading">正在打开书签</p>
  }

  return (
    <section className="review">
      <div className="review-head">
        <p className="progress-count">
          {queue.length > 0 && sessionTotal > 0
            ? scope === 'due'
              ? `${Math.min(seen + 1, sessionTotal)} / ${sessionTotal}`
              : `${Math.min(index + 1, queue.length)} / ${queue.length}`
            : '0 / 0'}
        </p>
        <div className="scope">
          <button type="button" className={scope === 'due' ? 'scope-btn is-active' : 'scope-btn'} onClick={() => setScope('due')}>
            到期
          </button>
          <span className="scope-dot">·</span>
          <button type="button" className={scope === 'all' ? 'scope-btn is-active' : 'scope-btn'} onClick={() => setScope('all')}>
            全部
          </button>
          {library.decks.length > 1 && (
            <select className="quiet-select deck-scope" value={deckId} onChange={(event) => setDeckId(event.target.value)}>
              <option value="all">全部牌组</option>
              {library.decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>
          )}
          {library.decks.length <= 1 && deckName && <span className="deck-scope-label">{deckName}</span>}
        </div>
      </div>
      <div className="progress-track" aria-hidden="true">
        <span className="progress-fill" style={{ width: `${progress}%` }} />
      </div>

      {!current && pool.length === 0 && (
        <div className="empty-stage">
          <h1 className="empty-title">还没有卡片</h1>
          <p className="empty-copy">回到阅读，点一个词，收进书签。</p>
          <button type="button" className="text-btn" onClick={() => go('/')}>
            去阅读
          </button>
        </div>
      )}

      {!current && pool.length > 0 && scope === 'due' && seen === 0 && (
        <div className="empty-stage">
          <h1 className="empty-title">没有到期的卡片</h1>
          <p className="empty-copy">这一叠还安稳。想现在过一遍，就看全部。</p>
          <button type="button" className="text-btn" onClick={openAll}>
            复习全部
          </button>
        </div>
      )}

      {!current && (seen > 0 || (scope === 'all' && pool.length > 0)) && pool.length > 0 && (
        <div className="empty-stage">
          <h1 className="empty-title">{scope === 'due' ? '这一遍看完了' : '全部过完了'}</h1>
          <p className="empty-copy">间隔已经记下。刷新之后还在。</p>
          {scope === 'all' && (
            <button type="button" className="text-btn" onClick={() => setIndex(0)}>
              从头再看
            </button>
          )}
        </div>
      )}

      {current && (
        <div className="review-stage">
          <CardFace card={current} revealed={revealed} tokenizer={tokenizer} onReveal={() => setRevealed(true)} />
          {revealed && (
            <div className="grades">
              {GRADE_ORDER.map((grade) => {
                const due = previewFsrs(current.fsrs, now)[grade]
                const label = formatInterval(new Date(), due)
                return (
                  <div key={grade} className="grade-slot">
                    <span className={grade === 'good' ? 'when is-recommended' : 'when'}>{label}</span>
                    <button
                      type="button"
                      className={grade === 'good' ? 'grade is-ink' : 'grade'}
                      onClick={() => commit(grade)}
                    >
                      {GRADE_LABEL[grade]}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
          <p className="hint">{revealed ? '1 重来 · 2 困难 · 3 一般 · 4 容易' : '空格 显示'}</p>
        </div>
      )}
    </section>
  )
}

function CardFace({
  card,
  revealed,
  tokenizer,
  onReveal,
}: {
  card: KnowledgeCard
  revealed: boolean
  tokenizer: TokenizerLike | null
  onReveal: () => void
}) {
  const tokens: AnalyzedToken[] = tokenizer ? analyzeLine((text) => tokenizer.tokenize(text), card.sentence) : []
  const meta = [card.scriptTitle, card.speaker].filter(Boolean).join(' · ')
  const sentenceCard = card.kind === 'sentence'

  const clozeAt = !sentenceCard && card.surface ? card.sentence.indexOf(card.surface) : -1

  return (
    <article className="review-card">
      <p className="card-kicker">{sentenceCard ? '整句' : '词'}</p>
      {!sentenceCard && (
        <h1 className="card-lemma jp" lang="ja">
          {card.lemma}
        </h1>
      )}
      {!sentenceCard && (
        <p className="card-reading kana" lang="ja">
          {card.reading}
        </p>
      )}
      {sentenceCard && (
        <div className="card-sentence is-hero jp" lang="ja">
          {revealed && tokens.length > 0 ? (
            <RubyLine tokens={tokens} selected={null} onSelect={() => undefined} />
          ) : (
            card.sentence
          )}
        </div>
      )}
      {sentenceCard && revealed && (
        <p className="card-reading kana" lang="ja">
          {card.reading}
        </p>
      )}
      {revealed && <p className="card-meaning">{card.meaning}</p>}
      {!sentenceCard && (
        <div className="card-sentence jp" lang="ja">
          {revealed && tokens.length > 0 ? (
            <RubyLine tokens={tokens} selected={null} onSelect={() => undefined} />
          ) : clozeAt >= 0 && card.surface ? (
            <>
              {card.sentence.slice(0, clozeAt)}
              <span className="blank" />
              {card.sentence.slice(clozeAt + card.surface.length)}
            </>
          ) : (
            card.sentence
          )}
        </div>
      )}
      {revealed && card.explanation && <p className="card-explain">{card.explanation}</p>}
      {meta && <p className="card-meta">{meta}</p>}
      {!revealed && (
        <button type="button" className="reveal" onClick={onReveal}>
          显示答案
        </button>
      )}
    </article>
  )
}

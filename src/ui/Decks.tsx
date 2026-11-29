import { useEffect, useState } from 'react'
import { toAnkiTsv, downloadText } from '../lib/anki.ts'
import { cardsInView, dueTodayLabel, matchesDeckQuery, reviewHref } from '../lib/deckActions.ts'
import { formatDue, isDue } from '../lib/interval.ts'
import type { Deck } from '../lib/db.ts'
import { manuscriptTitle } from '../lib/paste.ts'
import { useLibrary } from '../state/library.tsx'
import { CardEdit } from './CardEdit.tsx'

export function Decks({ go }: { go: (to: string) => void }) {
  const library = useLibrary()
  const [openId, setOpenId] = useState<string | null>(null)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const [now] = useState(() => new Date())
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const dueCount = library.cards.filter((card) => isDue(card.fsrs.due, now)).length

  async function createDeck() {
    const deck = await library.addDeck(name)
    if (!deck) {
      setToast(name.trim() ? '已经有这个名字' : '先写一个名字')
      return
    }
    setName('')
    setNaming(false)
    setToast(`已建立「${deck.name}」`)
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
      }))
    if (rows.length === 0) return
    downloadText(`shiori-${deck.name}.txt`, toAnkiTsv(rows))
  }

  if (!library.ready) return <p className="loading">正在打开书签</p>

  return (
    <section className="deck-page">
      <header className="deck-intro">
        <h1 className="deck-title">牌组</h1>
        <p className="deck-count">
          {library.decks.length} 叠 · {library.cards.length} 张
        </p>
        <p className="due-today">{dueTodayLabel(dueCount)}</p>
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

      {library.cards.length === 0 && (
        <div className="empty-stage left">
          <p className="kicker">书签</p>
          <p className="empty-lead">这一叠是空的。</p>
          <p className="empty-copy">在阅读里点一个词，收进来。</p>
          <button type="button" className="text-btn" onClick={() => go('/')}>
            去阅读
          </button>
        </div>
      )}

      {library.cards.length > 0 && query.trim() && !library.cards.some((card) => matchesDeckQuery(card, query)) && (
        <p className="note-line">没有找到。</p>
      )}

      {library.decks.map((deck) => {
        const cards = cardsInView(library.cards, deck.id, query)
        if (query.trim() && cards.length === 0) return null
        const href = reviewHref(deck.id, cards, query)
        const due = cards.filter((card) => isDue(card.fsrs.due, now)).length
        return (
          <section key={deck.id} className="deck-block">
            <div className="deck-head">
              <div>
                <h2 className="deck-name">{deck.name}</h2>
                <p className="deck-meta">
                  {cards.length} 张{due > 0 ? ` · ${due} 张到期` : ''}
                </p>
              </div>
              <div className="deck-tools">
                <button type="button" className="text-btn" disabled={!href} onClick={() => href && go(href)}>
                  复习这一叠
                </button>
                <button type="button" className="text-btn" onClick={() => exportDeck(deck)}>
                  导出
                </button>
              </div>
            </div>
            {cards.map((card) => {
              const open = openId === card.id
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
                      {card.meaning ? `　${card.meaning.split('\n')[0]}` : ''}
                    </span>
                  </button>
                  <span className="row-side">
                    <span className="row-when">{formatDue(card.fsrs.due, now)}</span>
                    <button type="button" className="text-btn" onClick={() => setEditingId(editingId === card.id ? null : card.id)}>
                      修改
                    </button>
                    <button type="button" className="text-btn" onClick={() => library.removeCard(card.id)}>
                      移出
                    </button>
                  </span>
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
              建立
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

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </section>
  )
}

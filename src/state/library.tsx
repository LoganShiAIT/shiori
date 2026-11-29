import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  appendExample,
  applyCardEdits,
  applyGrade,
  createKnowledgeCard,
  isSameCard,
  type CardDraft,
  type CardEdits,
  type CardExample,
  type KnowledgeCard,
} from '../lib/cards.ts'
import { defaultPrefs, openCardStore, type CardStore, type Deck, type ShioriPrefs } from '../lib/db.ts'
import type { StoredSitting } from '../lib/deckActions.ts'
import type { StoredScript } from '../lib/paste.ts'
import type { GradeName } from '../lib/schedule.ts'
import { DEFAULT_FURIGANA, type FuriganaMode } from '../lib/furiganaMode.ts'
import { DEFAULT_STUDY_MODE, type StudyMode } from '../lib/study.ts'

type LibraryApi = {
  ready: boolean
  persistent: boolean
  decks: Deck[]
  cards: KnowledgeCard[]
  studyMode: StudyMode
  furigana: FuriganaMode
  lastScriptId: string | null
  scripts: StoredScript[]
  sitting: StoredSitting | null
  addDeck: (name: string) => Promise<Deck | null>
  saveScript: (script: StoredScript) => Promise<void>
  removeScript: (id: string) => Promise<void>
  updateCard: (id: string, edits: CardEdits) => void
  addExample: (id: string, example: CardExample) => void
  setSitting: (sitting: StoredSitting | null) => void
  setFurigana: (mode: FuriganaMode) => void
  addCard: (draft: CardDraft) => Promise<'added' | 'duplicate'>
  grade: (id: string, name: GradeName) => void
  restoreCard: (card: KnowledgeCard) => void
  removeCard: (id: string) => void
  setStudyMode: (mode: StudyMode) => void
  setLastScriptId: (id: string | null) => void
}

const LibraryContext = createContext<LibraryApi | null>(null)

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [decks, setDecks] = useState<Deck[]>([])
  const [cards, setCards] = useState<KnowledgeCard[]>([])
  const [ready, setReady] = useState(false)
  const [persistent, setPersistent] = useState(true)
  const [studyMode, setStudyModeState] = useState<StudyMode>(DEFAULT_STUDY_MODE)
  const [furigana, setFuriganaState] = useState<FuriganaMode>(DEFAULT_FURIGANA)
  const [lastScriptId, setLastScriptIdState] = useState<string | null>(null)
  const [scripts, setScripts] = useState<StoredScript[]>([])
  const [sitting, setSittingState] = useState<StoredSitting | null>(null)
  const storeRef = useRef<CardStore | null>(null)
  const cardsRef = useRef(cards)
  const prefsRef = useRef<ShioriPrefs>(defaultPrefs())
  useEffect(() => {
    cardsRef.current = cards
  }, [cards])

  useEffect(() => {
    let cancel = false
    openCardStore()
      .then(({ store, persistent: stored }) => {
        if (cancel) return
        storeRef.current = store
        return store.load().then((data) => {
          if (cancel) return
          setDecks(data.decks)
          setCards(data.cards)
          prefsRef.current = data.prefs
          setStudyModeState(data.prefs.studyMode)
          setFuriganaState(data.prefs.furigana)
          setLastScriptIdState(data.prefs.lastScriptId)
          setSittingState(data.prefs.sitting)
          setScripts(data.scripts)
          setPersistent(stored)
          setReady(true)
        })
      })
      .catch(() => {
        if (cancel) return
        setPersistent(false)
        setReady(true)
      })
    return () => {
      cancel = true
    }
  }, [])

  const addDeck = useCallback(
    async (name: string) => {
      const trimmed = name.trim()
      if (!trimmed) return null
      if (decks.some((deck) => deck.name === trimmed)) return null
      const deck: Deck = {
        id: crypto.randomUUID(),
        name: trimmed,
        createdAt: new Date().toISOString(),
      }
      setDecks((prev) => [...prev, deck])
      await storeRef.current?.saveDeck(deck)
      return deck
    },
    [decks],
  )

  const addCard = useCallback(async (draft: CardDraft) => {
    if (cardsRef.current.some((card) => isSameCard(card, draft))) return 'duplicate' as const
    const card = createKnowledgeCard(draft, new Date())
    setCards((prev) => [...prev, card])
    await storeRef.current?.saveCard(card)
    return 'added' as const
  }, [])

  const grade = useCallback((id: string, name: GradeName) => {
    const current = cardsRef.current.find((card) => card.id === id)
    if (!current) return
    const next = applyGrade(current, name, new Date())
    setCards((prev) => prev.map((card) => (card.id === id ? next : card)))
    void storeRef.current?.saveCard(next)
  }, [])

  const restoreCard = useCallback((card: KnowledgeCard) => {
    setCards((prev) => prev.map((item) => (item.id === card.id ? card : item)))
    void storeRef.current?.saveCard(card)
  }, [])

  const removeCard = useCallback((id: string) => {
    setCards((prev) => prev.filter((card) => card.id !== id))
    void storeRef.current?.deleteCard(id)
  }, [])

  const addExample = useCallback((id: string, example: CardExample) => {
    const current = cardsRef.current.find((card) => card.id === id)
    if (!current) return
    const next = appendExample(current, example)
    if (next === current) return
    setCards((prev) => prev.map((card) => (card.id === id ? next : card)))
    void storeRef.current?.saveCard(next)
  }, [])

  const setFurigana = useCallback((mode: FuriganaMode) => {
    const next = { ...prefsRef.current, furigana: mode }
    prefsRef.current = next
    setFuriganaState(mode)
    void storeRef.current?.savePrefs(next)
  }, [])

  const setStudyMode = useCallback((mode: StudyMode) => {
    const next = { ...prefsRef.current, studyMode: mode }
    prefsRef.current = next
    setStudyModeState(mode)
    void storeRef.current?.savePrefs(next)
  }, [])

  const saveScript = useCallback(async (script: StoredScript) => {
    setScripts((prev) => {
      const index = prev.findIndex((item) => item.id === script.id)
      if (index < 0) return [...prev, script]
      const next = [...prev]
      next[index] = script
      return next
    })
    await storeRef.current?.saveScript(script)
  }, [])

  const removeScript = useCallback(async (id: string) => {
    setScripts((prev) => prev.filter((script) => script.id !== id))
    if (prefsRef.current.lastScriptId === id) {
      const next = { ...prefsRef.current, lastScriptId: null }
      prefsRef.current = next
      setLastScriptIdState(null)
      void storeRef.current?.savePrefs(next)
    }
    await storeRef.current?.deleteScript(id)
  }, [])

  const updateCard = useCallback((id: string, edits: CardEdits) => {
    const current = cardsRef.current.find((card) => card.id === id)
    if (!current) return
    const next = applyCardEdits(current, edits)
    setCards((prev) => prev.map((card) => (card.id === id ? next : card)))
    void storeRef.current?.saveCard(next)
  }, [])

  const setSitting = useCallback((nextSitting: StoredSitting | null) => {
    const next = { ...prefsRef.current, sitting: nextSitting }
    prefsRef.current = next
    setSittingState(nextSitting)
    void storeRef.current?.savePrefs(next)
  }, [])

  const setLastScriptId = useCallback((id: string | null) => {
    const next = { ...prefsRef.current, lastScriptId: id }
    prefsRef.current = next
    setLastScriptIdState(id)
    void storeRef.current?.savePrefs(next)
  }, [])

  const api = useMemo<LibraryApi>(
    () => ({
      ready,
      persistent,
      decks,
      cards,
      studyMode,
      furigana,
      lastScriptId,
      scripts,
      sitting,
      addDeck,
      saveScript,
      removeScript,
      updateCard,
      addExample,
      setSitting,
      setFurigana,
      addCard,
      grade,
      restoreCard,
      removeCard,
      setStudyMode,
      setLastScriptId,
    }),
    [
      ready,
      persistent,
      decks,
      cards,
      studyMode,
      furigana,
      lastScriptId,
      scripts,
      sitting,
      addDeck,
      saveScript,
      removeScript,
      updateCard,
      addExample,
      setSitting,
      setFurigana,
      addCard,
      grade,
      restoreCard,
      removeCard,
      setStudyMode,
      setLastScriptId,
    ],
  )

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>
}

export function useLibrary(): LibraryApi {
  const value = useContext(LibraryContext)
  if (!value) throw new Error('页面还没有准备好牌组')
  return value
}

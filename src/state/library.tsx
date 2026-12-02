import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  appendExample,
  applyCardEdits,
  applyGrade,
  createKnowledgeCard,
  isSameCard,
  removeExample,
  resetCardSchedule,
  selectExample,
  suspendCard,
  unsuspendCard,
  type CardDraft,
  type CardEdits,
  type CardExample,
  type KnowledgeCard,
} from '../lib/cards.ts'
import { mergeAnkiRows, type AnkiRow } from '../lib/anki.ts'
import { mergeBackup, type ShioriBackup } from '../lib/backup.ts'
import { createDeckRecord, moveCard, removeDeck, renameDeck } from '../lib/deckEdit.ts'
import { defaultPrefs, openCardStore, type CardStore, type Deck, type ShioriPrefs } from '../lib/db.ts'
import type { StoredSitting } from '../lib/deckActions.ts'
import { reviseCardsForScript, type StoredScript } from '../lib/paste.ts'
import type { GradeName } from '../lib/schedule.ts'
import { DEFAULT_DECK_ID } from '../data/lexicon.ts'
import { DEFAULT_FURIGANA, type FuriganaMode } from '../lib/furiganaMode.ts'
import { withKnown } from '../lib/known.ts'
import { removeEntry, upsertEntry, type UserDictEntry } from '../lib/userDict.ts'
import { DEFAULT_STUDY_MODE, type StudyMode } from '../lib/study.ts'
import { browserPrefStore } from '../lib/reviewPrefs.ts'
import { loadToday, noteAdded, noteReview, saveToday, undoReview, type TodayLog } from '../lib/today.ts'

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
  selectExample: (id: string, index: number) => void
  removeExample: (id: string, index: number) => void
  renameDeck: (id: string, name: string) => Promise<boolean>
  removeDeck: (id: string) => Promise<boolean>
  moveCard: (id: string, deckId: string) => void
  setSuspended: (id: string, suspended: boolean) => void
  resetCard: (id: string) => void
  importBackup: (backup: ShioriBackup) => Promise<void>
  importTsv: (deckId: string, rows: AnkiRow[]) => number
  setSitting: (sitting: StoredSitting | null) => void
  setFurigana: (mode: FuriganaMode) => void
  addCard: (draft: CardDraft) => Promise<'added' | 'duplicate'>
  grade: (id: string, name: GradeName) => void
  restoreCard: (card: KnowledgeCard) => void
  removeCard: (id: string) => void
  undoTodayReview: () => void
  setStudyMode: (mode: StudyMode) => void
  setLastScriptId: (id: string | null) => void
  chosenDeckId: string
  setChosenDeckId: (id: string) => void
  knownWords: string[]
  setKnown: (lemma: string, known: boolean) => void
  userDictionary: UserDictEntry[]
  saveUserEntry: (input: { term: string; reading: string; meaning: string }) => void
  removeUserEntry: (term: string) => void
  replaceUserDictionary: (entries: UserDictEntry[]) => void
  today: TodayLog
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
  const [chosenDeckId, setChosenDeckIdState] = useState(DEFAULT_DECK_ID)
  const [scripts, setScripts] = useState<StoredScript[]>([])
  const [sitting, setSittingState] = useState<StoredSitting | null>(null)
  const [knownWords, setKnownWords] = useState<string[]>([])
  const [userDictionary, setUserDictionary] = useState<UserDictEntry[]>([])
  const [today, setToday] = useState<TodayLog>(() => loadToday(browserPrefStore()))
  const todayRef = useRef(today)
  const storeRef = useRef<CardStore | null>(null)
  const cardsRef = useRef(cards)
  const scriptsRef = useRef(scripts)
  const knownRef = useRef(knownWords)
  const dictRef = useRef(userDictionary)
  const prefsRef = useRef<ShioriPrefs>(defaultPrefs())
  useEffect(() => {
    cardsRef.current = cards
  }, [cards])
  useEffect(() => {
    todayRef.current = today
  }, [today])
  useEffect(() => {
    scriptsRef.current = scripts
  }, [scripts])
  useEffect(() => {
    knownRef.current = knownWords
  }, [knownWords])
  useEffect(() => {
    dictRef.current = userDictionary
  }, [userDictionary])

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
          setChosenDeckIdState(data.prefs.chosenDeckId)
          setSittingState(data.prefs.sitting)
          setScripts(data.scripts)
          knownRef.current = data.knownWords
          setKnownWords(data.knownWords)
          dictRef.current = data.userDictionary
          setUserDictionary(data.userDictionary)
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
      const deck = createDeckRecord(name, decks, new Date())
      if (!deck) return null
      setDecks((prev) => [...prev, deck])
      await storeRef.current?.saveDeck(deck)
      return deck
    },
    [decks],
  )

  const renameDeckById = useCallback(
    async (id: string, name: string) => {
      const next = renameDeck(decks, id, name)
      if (!next) return false
      setDecks(next)
      const changed = next.find((deck) => deck.id === id)
      if (changed) await storeRef.current?.saveDeck(changed)
      return true
    },
    [decks],
  )

  const removeDeckById = useCallback(async (id: string) => {
    const next = removeDeck(decks, cardsRef.current, id)
    if (!next) return false
    const gone = cardsRef.current.filter((card) => card.deckId === id)
    setDecks(next.decks)
    setCards(next.cards)
    cardsRef.current = next.cards
    await storeRef.current?.deleteDeck(id)
    for (const card of gone) await storeRef.current?.deleteCard(card.id)
    return true
  }, [decks])

  const setSuspended = useCallback((id: string, suspended: boolean) => {
    const current = cardsRef.current.find((card) => card.id === id)
    if (!current) return
    const next = suspended ? suspendCard(current) : unsuspendCard(current)
    if (next === current) return
    setCards((prev) => prev.map((card) => (card.id === id ? next : card)))
    void storeRef.current?.saveCard(next)
  }, [])

  const resetCard = useCallback((id: string) => {
    const current = cardsRef.current.find((card) => card.id === id)
    if (!current) return
    const next = resetCardSchedule(current, new Date())
    const cards = cardsRef.current.map((card) => (card.id === id ? next : card))
    cardsRef.current = cards
    setCards(cards)
    void storeRef.current?.saveCard(next)
  }, [])

  const moveCardTo = useCallback((id: string, deckId: string) => {
    const current = cardsRef.current.find((card) => card.id === id)
    if (!current) return
    const next = moveCard(current, deckId)
    if (next === current) return
    setCards((prev) => prev.map((card) => (card.id === id ? next : card)))
    void storeRef.current?.saveCard(next)
  }, [])

  const importTsvRows = useCallback((deckId: string, rows: AnkiRow[]) => {
    const mine = cardsRef.current.filter((card) => card.deckId === deckId)
    const merged = mergeAnkiRows(mine, rows, deckId, new Date())
    const next = [...cardsRef.current.filter((card) => card.deckId !== deckId), ...merged.cards]
    setCards(next)
    cardsRef.current = next
    for (const card of merged.cards) void storeRef.current?.saveCard(card)
    return merged.read
  }, [])

  const applySnapshot = useCallback(async (backup: ShioriBackup) => {
    const merged = mergeBackup(
      {
        decks,
        cards: cardsRef.current,
        scripts,
        prefs: prefsRef.current,
        knownWords: knownRef.current,
        userDictionary: dictRef.current,
      },
      backup,
    )
    setDecks(merged.decks)
    setCards(merged.cards)
    setScripts(merged.scripts)
    setChosenDeckIdState(merged.prefs.chosenDeckId)
    knownRef.current = merged.knownWords
    setKnownWords(merged.knownWords)
    const dictionary = merged.userDictionary ?? []
    dictRef.current = dictionary
    setUserDictionary(dictionary)
    const nextPrefs = { ...prefsRef.current, chosenDeckId: merged.prefs.chosenDeckId }
    prefsRef.current = nextPrefs
    cardsRef.current = merged.cards
    if (merged.today) {
      const savedToday = saveToday(browserPrefStore(), merged.today)
      todayRef.current = savedToday
      setToday(savedToday)
    }
    await storeRef.current?.savePrefs(nextPrefs)
    await storeRef.current?.saveKnown(merged.knownWords)
    await storeRef.current?.saveUserDictionary(dictionary)
    for (const deck of merged.decks) await storeRef.current?.saveDeck(deck)
    for (const card of merged.cards) await storeRef.current?.saveCard(card)
    for (const script of merged.scripts) await storeRef.current?.saveScript(script)
  }, [decks, scripts])

  const addCard = useCallback(async (draft: CardDraft) => {
    if (cardsRef.current.some((card) => isSameCard(card, draft))) return 'duplicate' as const
    const card = createKnowledgeCard(draft, new Date())
    const nextToday = saveToday(browserPrefStore(), noteAdded(todayRef.current, new Date()))
    todayRef.current = nextToday
    setToday(nextToday)
    setCards((prev) => [...prev, card])
    await storeRef.current?.saveCard(card)
    return 'added' as const
  }, [])

  const grade = useCallback((id: string, name: GradeName) => {
    const current = cardsRef.current.find((card) => card.id === id)
    if (!current) return
    const next = applyGrade(current, name, new Date())
    const nextToday = saveToday(browserPrefStore(), noteReview(todayRef.current, new Date()))
    todayRef.current = nextToday
    setToday(nextToday)
    setCards((prev) => prev.map((card) => (card.id === id ? next : card)))
    void storeRef.current?.saveCard(next)
  }, [])

  const undoTodayReview = useCallback(() => {
    const nextToday = saveToday(browserPrefStore(), undoReview(todayRef.current, new Date()))
    todayRef.current = nextToday
    setToday(nextToday)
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

  const chooseExample = useCallback((id: string, index: number) => {
    const current = cardsRef.current.find((card) => card.id === id)
    if (!current) return
    const next = selectExample(current, index)
    if (next === current) return
    setCards((prev) => prev.map((card) => (card.id === id ? next : card)))
    void storeRef.current?.saveCard(next)
  }, [])

  const dropExample = useCallback((id: string, index: number) => {
    const current = cardsRef.current.find((card) => card.id === id)
    if (!current) return
    const next = removeExample(current, index)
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
    const previous = scriptsRef.current.find((item) => item.id === script.id)
    setScripts((prev) => {
      const index = prev.findIndex((item) => item.id === script.id)
      const next = index < 0 ? [...prev, script] : prev.map((item, itemIndex) => (itemIndex === index ? script : item))
      scriptsRef.current = next
      return next
    })
    const current = cardsRef.current
    const revised = previous ? reviseCardsForScript(current, previous, script) : current
    const changed = revised.filter((card, index) => card !== current[index])
    if (changed.length > 0) {
      cardsRef.current = revised
      setCards(revised)
    }
    await storeRef.current?.saveScript(script)
    for (const card of changed) await storeRef.current?.saveCard(card)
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

  const setChosenDeckId = useCallback((id: string) => {
    setChosenDeckIdState(id)
    const next = { ...prefsRef.current, chosenDeckId: id }
    prefsRef.current = next
    void storeRef.current?.savePrefs(next)
  }, [])

  const setKnown = useCallback((lemma: string, known: boolean) => {
    const next = withKnown(knownRef.current, lemma, known)
    knownRef.current = next
    setKnownWords(next)
    void storeRef.current?.saveKnown(next)
  }, [])

  const saveUserEntry = useCallback((input: { term: string; reading: string; meaning: string }) => {
    const next = upsertEntry(dictRef.current, input, new Date())
    dictRef.current = next
    setUserDictionary(next)
    void storeRef.current?.saveUserDictionary(next)
  }, [])

  const removeUserEntry = useCallback((term: string) => {
    const next = removeEntry(dictRef.current, term)
    dictRef.current = next
    setUserDictionary(next)
    void storeRef.current?.saveUserDictionary(next)
  }, [])

  const replaceUserDictionary = useCallback((entries: UserDictEntry[]) => {
    dictRef.current = entries
    setUserDictionary(entries)
    void storeRef.current?.saveUserDictionary(entries)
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
      selectExample: chooseExample,
      removeExample: dropExample,
      renameDeck: renameDeckById,
      removeDeck: removeDeckById,
      moveCard: moveCardTo,
      setSuspended,
      resetCard,
      importBackup: applySnapshot,
      importTsv: importTsvRows,
      setSitting,
      setFurigana,
      addCard,
      grade,
      restoreCard,
      removeCard,
      setStudyMode,
      setLastScriptId,
      chosenDeckId,
      setChosenDeckId,
      knownWords,
      setKnown,
      userDictionary,
      saveUserEntry,
      removeUserEntry,
      replaceUserDictionary,
      today,
      undoTodayReview,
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
      chooseExample,
      dropExample,
      renameDeckById,
      removeDeckById,
      moveCardTo,
      setSuspended,
      resetCard,
      applySnapshot,
      importTsvRows,
      setSitting,
      setFurigana,
      addCard,
      grade,
      restoreCard,
      removeCard,
      setStudyMode,
      setLastScriptId,
      chosenDeckId,
      setChosenDeckId,
      knownWords,
      setKnown,
      userDictionary,
      saveUserEntry,
      removeUserEntry,
      replaceUserDictionary,
      today,
      undoTodayReview,
    ],
  )

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>
}

export function useLibrary(): LibraryApi {
  const value = useContext(LibraryContext)
  if (!value) throw new Error('页面还没有准备好牌组')
  return value
}

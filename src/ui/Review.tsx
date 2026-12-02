import { useEffect, useMemo, useRef, useState } from 'react'
import { cardSurfaceLabel, exampleRemovePrompt, listedExamples, nextExampleIndex, reviewBackNote, reviewSentence, type KnowledgeCard } from '../lib/cards.ts'
import { clozeSpan } from '../lib/cloze.ts'
import {
  canUndo,
  dueTodayLabel,
  liveUndoStack,
  restoredReview,
  readerHref,
  readerJumpFor,
  returnToScriptHref,
  reviewCountdown,
  reviewDeckChoices,
  reviewDeckLabel,
  sameSitting,
  savedLemmas,
  undoInView,
  type ScriptRef,
  type StoredSitting,
  type UndoEntry,
} from '../lib/deckActions.ts'
import { SAMPLES } from '../data/samples.ts'
import { cardInSource, manuscriptTitle, orderedSourceTitles, sourceLine, sourceTabLabel, truncatedTitle } from '../lib/paste.ts'
import { FURIGANA_LABEL, FURIGANA_MODES } from '../lib/furiganaMode.ts'
import { knownLemmas } from '../lib/known.ts'
import { formatInterval, isSchedulableDue } from '../lib/interval.ts'
import { GRADE_LABEL, GRADE_ORDER, previewFsrs, type GradeName } from '../lib/schedule.ts'
import {
  emptyDueCopy,
  emptyTally,
  facePlan,
  listenCue,
  LISTEN_AGAIN,
  listeningFace,
  reviewSpeechControls,
  reviewPhase,
  sessionEndActions,
  sessionRecapLine,
  STUDY_MODE_LABEL,
  STUDY_MODES,
  type SessionTally,
  type StudyMode,
} from '../lib/study.ts'
import { dropHardCard, hardRecapCopy, hardWordRows, noteHardCard } from '../lib/hardRecap.ts'
import { todayLine } from '../lib/today.ts'
import { answerMatches } from '../lib/jaFold.ts'
import {
  WRITE_NOTE_LABEL,
  WROTE_NOTE_LABEL,
  appendStudyNote,
  hardNoteBlock,
  loadStudyNotes,
  noteTarget,
  saveStudyNotes,
} from '../lib/studyJournal.ts'
import { loadCharacterVoices, voiceForReview } from '../lib/characterVoices.ts'
import { placeSnoozed, snoozeHint, snoozeIsLast } from '../lib/reviewQueue.ts'
import { explanationWithMeaning } from '../lib/explain.ts'
import { SLOW_SPEECH_RATE, browserSpeech, haltSpeech, readingSpeech, reviewSpeechChange, speakText } from '../lib/speech.ts'
import { DEFAULT_VOICE_LABEL, listJapaneseVoices, loadVoiceURI, saveVoiceURI, type VoiceOption } from '../lib/voice.ts'
import {
  REVIEW_HINT,
  autoSpeechText,
  browserPrefStore,
  contextPieces,
  loadSpeechPrefs,
  reviewFrontLabel,
  reviewKeyWhen,
  saveSpeechPrefs,
  shownFront,
  speechRateLabel,
  SPEECH_RATES,
  type ReviewFront,
  type SpeechPrefs,
} from '../lib/reviewPrefs.ts'
import {
  NEW_CARD_LIMITS,
  freshShuffleSeed,
  loadQueuePrefs,
  newLimitLabel,
  queueOrderLabel,
  saveQueuePrefs,
  shapeQueue,
  type QueueOrder,
  type QueuePrefs,
} from '../lib/reviewQueue.ts'
import { reviewBackUsage } from '../lib/morphology.ts'
import { analyzeLine, sentenceReading, type AnalyzedToken } from '../lib/tokens.ts'
import { applyUserReadings, type UserDictEntry } from '../lib/userDict.ts'
import { useLibrary } from '../state/library.tsx'
import { CardEdit } from './CardEdit.tsx'
import type { CardEdits } from '../lib/cards.ts'
import {
  browserStore,
  buildExplainMessages,
  completeChat,
  dialogueContext,
  explanationCacheKey,
  loadAiSettings,
  loadExplainCache,
  parseAiExplanation,
  readExplainCache,
  resolveAiSettings,
  saveExplainCache,
  writeExplainCache,
  type AiSections,
} from '../lib/aiExplain.ts'
import { PhraseText } from './Phrase.tsx'
import { RubyLine } from './Ruby.tsx'
import { SlowReplay, SpeakButton } from './Speak.tsx'
import { CYCLE_LABEL, cycleExamples, nextCycle, showCycle, type CycleExample } from '../lib/exampleCycle.ts'
import { useTokenizer } from './useTokenizer.ts'
import type { TokenizerLike } from '../lib/browserTokenizer.ts'

type Scope = 'due' | 'all'

export function Review({ go }: { go: (to: string) => void }) {
  const library = useLibrary()
  const { tokenizer } = useTokenizer()
  const [scope, setScope] = useState<Scope>('due')
  const [deckId, setDeckId] = useState(() => new URLSearchParams(window.location.search).get('deck') || 'all')
  const [source, setSource] = useState<string | null>(() => new URLSearchParams(window.location.search).get('source'))
  const [cardIds] = useState(() => {
    const raw = new URLSearchParams(window.location.search).get('cards')
    if (!raw) return null as Set<string> | null
    const ids = raw.split(',').filter(Boolean)
    return ids.length ? new Set(ids) : null
  })
  const [recapIds, setRecapIds] = useState<string[] | null>(null)
  const [hardIds, setHardIds] = useState<string[]>([])
  const [noted, setNoted] = useState(false)
  const [cycle, setCycle] = useState({ id: '', at: 0 })
  const notedTimer = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (notedTimer.current != null) window.clearTimeout(notedTimer.current)
    },
    [],
  )
  const [snoozed, setSnoozed] = useState<string[]>([])
  const [parked, setParked] = useState<string[]>([])
  const [revealed, setRevealed] = useState(false)
  const [cardEditing, setCardEditing] = useState(false)
  const [editPulse, setEditPulse] = useState(0)
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState(0)
  const [sessionTotal, setSessionTotal] = useState(0)
  const [anchor, setAnchor] = useState(() => Date.now())
  const [studyMode, setStudyMode] = useState<StudyMode>(library.studyMode)
  const [tally, setTally] = useState<SessionTally>(emptyTally)
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([])
  const [speechPrefs, setSpeechPrefs] = useState<SpeechPrefs>(() => loadSpeechPrefs(browserPrefStore()))
  const [voiceURI, setVoiceURI] = useState(() => loadVoiceURI(browserPrefStore()))
  const [voices, setVoices] = useState<VoiceOption[]>(() => listJapaneseVoices())
  const [queuePrefs, setQueuePrefs] = useState<QueuePrefs>(() => loadQueuePrefs(browserPrefStore()))
  const [focusId, setFocusId] = useState<string | null>(null)
  const [deckMenu, setDeckMenu] = useState(false)
  const cardsRef = useRef(library.cards)
  const sittingRef = useRef<StoredSitting | null>(library.sitting)
  const setSittingRef = useRef(library.setSitting)
  sittingRef.current = library.sitting
  setSittingRef.current = library.setSitting

  useEffect(() => {
    cardsRef.current = library.cards
  }, [library.cards])

  const catalog = useMemo<ScriptRef[]>(
    () => [
      ...SAMPLES.map((item) => ({ id: item.id, title: item.title, lines: item.lines })),
      ...library.scripts.map((item) => ({ id: item.id, title: item.title, lines: item.lines })),
    ],
    [library.scripts],
  )
  const books = useMemo(
    () => {
      if (!tokenizer) return []
      return catalog.map((book) => ({
        id: book.id,
        title: book.title,
        lines: book.lines.map((line) => {
          const full = line as { text: string; type?: string; speaker?: string }
          return { text: full.text, speaker: full.type === 'speech' ? (full.speaker ?? '') : '' }
        }),
        tokens: book.lines.map((line) =>
          applyUserReadings(analyzeLine((text) => tokenizer.tokenize(text), line.text), library.userDictionary).map((token) => ({
            lemma: token.lemma,
            surface: token.surface,
            reading: token.reading,
          })),
        ),
      }))
    },
    [tokenizer, catalog, library.userDictionary],
  )
  const known = useMemo(() => knownLemmas(library.knownWords, library.cards), [library.knownWords, library.cards])
  const limitIds = recapIds ?? (cardIds ? [...cardIds] : null)
  const filterKey = limitIds ? [...limitIds].sort().join(',') : ''
  const sources = orderedSourceTitles(library.cards, SAMPLES, library.scripts)
  const inView = (card: KnowledgeCard) => !source || cardInSource(card, source, catalog)
  const pool = library.cards.filter((card) => {
    if (deckId !== 'all' && card.deckId !== deckId) return false
    if (limitIds && !limitIds.includes(card.id)) return false
    return inView(card)
  })
  const sessionKey = `${scope}:${deckId}:${filterKey}:${source ?? ''}:${library.ready}`

  useEffect(() => {
    if (!library.ready || deckId === 'all') return
    if (!library.decks.some((deck) => deck.id === deckId)) setDeckId('all')
  }, [deckId, library.decks, library.ready])

  useEffect(() => {
    if (!library.ready) return
    const stamp = new Date()
    const rows = cardsRef.current.filter((card) => {
      if (deckId !== 'all' && card.deckId !== deckId) return false
      if (limitIds && !limitIds.includes(card.id)) return false
      return !source || cardInSource(card, source, catalog)
    })
    const dueNow = rows.filter((card) => isSchedulableDue(card, stamp))
    setAnchor(stamp.getTime())
    const limited = shapeQueue(dueNow, {
      order: queuePrefs.order,
      seed: queuePrefs.seed,
      newLimit: limitIds ? 'all' : queuePrefs.newLimit,
    })
    setSessionTotal(scope === 'due' ? limited.length : rows.length)
    setSeen(0)
    setIndex(0)
    setRevealed(false)
    setTally(emptyTally())
    setHardIds([])
    setSnoozed([])
    setParked([])
    setFocusId(null)
    const stored = sittingRef.current
    if (sameSitting(stored, deckId)) {
      const live = liveUndoStack(cardsRef.current, stored?.entries ?? [])
      setUndoStack(live)
      if (stored && live.length !== stored.entries.length) {
        const pruned = { ...stored, entries: live }
        sittingRef.current = pruned
        setSittingRef.current(pruned)
      }
    } else {
      const fresh: StoredSitting = { id: crypto.randomUUID(), scope, deckId, filterKey, entries: [] }
      sittingRef.current = fresh
      setUndoStack([])
      setSittingRef.current(fresh)
    }
  }, [sessionKey, deckId, scope, filterKey, source, catalog, queuePrefs.order, queuePrefs.newLimit, queuePrefs.seed])

  const now = new Date(anchor)
  const queueSource = scope === 'due' ? pool.filter((card) => isSchedulableDue(card, now)) : pool
  const queue = placeSnoozed(
    shapeQueue(queueSource, {
      order: queuePrefs.order,
      seed: queuePrefs.seed,
      newLimit: scope === 'due' && !limitIds ? queuePrefs.newLimit : 'all',
    }),
    snoozed,
    parked,
  )
  const focused = focusId ? pool.find((card) => card.id === focusId) : undefined
  const current = focused ?? (scope === 'due' ? queue[0] : queue[index])
  const turns = useMemo(() => (current ? cycleExamples(current, books) : []), [current, books])
  const cycleAt = cycle.id === current?.id ? cycle.at : 0
  const shownExample: CycleExample | undefined = turns[cycleAt] ?? turns[0]
  const shownSentence = shownExample?.text || (current ? reviewSentence(current) : '')
  function cycleSentence() {
    if (!current || !showCycle(turns)) return
    setCycle({ id: current.id, at: nextCycle(cycleAt, turns.length) })
  }
  function voiceForShown(card: KnowledgeCard) {
    return voiceForReview(loadCharacterVoices(browserPrefStore()), {
      speaker: shownExample && card.id === current?.id ? shownExample.speaker : card.speaker,
      scriptId: shownExample && card.id === current?.id ? shownExample.scriptId : card.scriptId,
      sentence: shownExample && card.id === current?.id ? shownExample.text : reviewSentence(card),
    })
  }
  const speechContext = useRef<{ cardId: string; mode: StudyMode } | null>(null)

  useEffect(() => {
    const next = { cardId: current?.id ?? '', mode: studyMode }
    if (reviewSpeechChange(speechContext.current, next)) haltSpeech(browserSpeech())
    speechContext.current = next
  }, [current?.id, studyMode])

  const voiceRef = useRef<{ cardId: string; revealed: boolean; front: ReviewFront } | null>(null)
  useEffect(() => {
    if (!current) return
    const next = { cardId: current.id, revealed, front: speechPrefs.front }
    const prev = voiceRef.current
    const cardChanged = Boolean(prev && prev.cardId !== next.cardId)
    const flipped = Boolean(prev && prev.cardId === next.cardId && prev.revealed !== next.revealed)
    const frontChanged = Boolean(prev && prev.front !== next.front)
    voiceRef.current = next
    if (!speechPrefs.auto || (studyMode === 'listen' && !revealed) || (prev && !cardChanged && !flipped && !frontChanged)) return
    const text = autoSpeechText(speechPrefs.front, revealed, {
      lemma: current.lemma,
      reading: current.reading,
      sentence: shownSentence,
    })
    try {
      speakText(browserSpeech(voiceForShown(current)), text)
    } catch {
      /* no voice in this browser */
    }
  }, [current, revealed, speechPrefs.auto, speechPrefs.front, studyMode, shownSentence])

  const listenSeen = useRef<{ cardId: string; mode: StudyMode } | null>(null)
  useEffect(() => {
    const next = { cardId: current?.id ?? '', mode: studyMode, revealed }
    const prev = listenSeen.current
    listenSeen.current = { cardId: next.cardId, mode: next.mode }
    if (!current || !listenCue(prev, next)) return
    const text = autoSpeechText(speechPrefs.front, false, {
      lemma: current.lemma,
      reading: current.reading,
      sentence: shownSentence,
    })
    try {
      speakText(browserSpeech(voiceForShown(current)), text)
    } catch {
      /* no voice in this browser */
    }
  }, [current, studyMode, revealed, speechPrefs.front, shownSentence])

  useEffect(() => () => haltSpeech(browserSpeech()), [])

  useEffect(() => {
    const refresh = () => setVoices(listJapaneseVoices())
    refresh()
    const synth = window.speechSynthesis
    synth?.addEventListener?.('voiceschanged', refresh)
    const later = window.setTimeout(refresh, 300)
    return () => {
      synth?.removeEventListener?.('voiceschanged', refresh)
      window.clearTimeout(later)
    }
  }, [])

  useEffect(() => {
    if (library.ready) setStudyMode(library.studyMode)
  }, [library.ready, library.studyMode])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement | null)?.tagName ?? ''
      const lastUndo = undoStack[undoStack.length - 1]
      const ready = canUndo(library.cards, lastUndo) && undoInView(lastUndo, pool)
      if (reviewKeyWhen(cardEditing, tag, event.key, revealed, ready) === 'none' && (cardEditing || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) {
        return
      }
      if (event.key === 'Backspace' && ready && !cardEditing && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault()
        undoLast()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const action = reviewKeyWhen(cardEditing, tag, event.key, revealed, ready)
      if (action === 'undo') {
        event.preventDefault()
        undoLast()
        return
      }
      if (action === 'speak' && current) {
        event.preventDefault()
        const text = autoSpeechText(speechPrefs.front, studyMode === 'listen' ? false : revealed, {
          lemma: current.lemma,
          reading: current.reading,
          sentence: shownSentence,
        })
        try {
          speakText(browserSpeech(voiceForShown(current)), text)
        } catch {
          /* no voice in this browser */
        }
        return
      }
      if (action === 'slow' && current) {
        event.preventDefault()
        const text = autoSpeechText(speechPrefs.front, studyMode === 'listen' ? false : revealed, {
          lemma: current.lemma,
          reading: current.reading,
          sentence: shownSentence,
        })
        try {
          speakText(browserSpeech(voiceForShown(current), SLOW_SPEECH_RATE), text)
        } catch {
          /* no voice in this browser */
        }
        return
      }
      if (action === 'edit') {
        event.preventDefault()
        setEditPulse((value) => value + 1)
        return
      }
      if (action === 'snooze') {
        event.preventDefault()
        snoozeCurrent()
        return
      }
      if (action === 'flip') {
        event.preventDefault()
        setRevealed(true)
        return
      }
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        return
      }
      if (!current) return
      if (action === 'again' || action === 'hard' || action === 'good' || action === 'easy') {
        event.preventDefault()
        commit(action)
        return
      }
      if (event.key === '[' || event.key === '【') {
        event.preventDefault()
        const index = STUDY_MODES.indexOf(studyMode)
        const next = STUDY_MODES[(index + STUDY_MODES.length - 1) % STUDY_MODES.length] ?? 'read'
        library.setStudyMode(next)
        setRevealed(false)
        return
      }
      if (event.key === ']' || event.key === '】') {
        event.preventDefault()
        const index = STUDY_MODES.indexOf(studyMode)
        const next = STUDY_MODES[(index + 1) % STUDY_MODES.length] ?? 'read'
        library.setStudyMode(next)
        setRevealed(false)
        return
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function undoLast() {
    const live = liveUndoStack(library.cards, sittingRef.current?.entries ?? undoStack)
    const entry = live[live.length - 1]
    if (!entry || !canUndo(library.cards, entry)) {
      setUndoStack([])
      return
    }
    if (entry.snooze) {
      const entries = live.slice(0, -1)
      const nextSitting: StoredSitting = {
        ...(sittingRef.current ?? { id: crypto.randomUUID(), scope, deckId, filterKey, entries: [] }),
        entries,
      }
      sittingRef.current = nextSitting
      library.setSitting(nextSitting)
      setUndoStack(entries)
      setSnoozed((ids) => ids.filter((id) => id !== entry.before.id))
      setParked((ids) => ids.filter((id) => id !== entry.before.id))
      setFocusId(entry.before.id)
      setRevealed(false)
      if (scope === 'all') setIndex(entry.index ?? 0)
      return
    }
    const restored = restoredReview(library.cards, entry)
    const card = restored.cards.find((item) => item.id === entry.before.id)
    if (card) library.restoreCard(card)
    const entries = live.slice(0, -1)
    const nextSitting: StoredSitting = {
      ...(sittingRef.current ?? { id: crypto.randomUUID(), scope, deckId, filterKey, entries: [] }),
      entries,
    }
    sittingRef.current = nextSitting
    library.setSitting(nextSitting)
    setUndoStack(entries)
    setFocusId(entry.before.id)
    setRevealed(false)
    setSeen((value) => Math.max(0, value - 1))
    setTally((value) => ({
      ...value,
      reviewed: Math.max(0, value.reviewed - 1),
      [entry.grade]: Math.max(0, value[entry.grade] - 1),
    }))
    library.undoTodayReview()
    if (entry.grade === 'again' || entry.grade === 'hard') {
      setHardIds((ids) => dropHardCard(ids, entry.before.id))
    }
    if (scope === 'all') setIndex(restored.index)
  }

  function commit(grade: GradeName) {
    if (!current) return
    const entry: UndoEntry = { before: current, grade, index: scope === 'all' ? index : 0 }
    const base: StoredSitting = sittingRef.current ?? {
      id: crypto.randomUUID(),
      scope,
      deckId,
      filterKey,
      entries: [],
    }
    const nextSitting = { ...base, scope, deckId, filterKey, entries: [...base.entries, entry] }
    sittingRef.current = nextSitting
    library.setSitting(nextSitting)
    setUndoStack(nextSitting.entries)
    setFocusId(null)
    library.grade(current.id, grade)
    setRevealed(false)
    setSeen((value) => value + 1)
    setTally((value) => ({ ...value, reviewed: value.reviewed + 1, [grade]: value[grade] + 1 }))
    setHardIds((ids) => noteHardCard(ids, current.id, grade))
    if (scope === 'all') setIndex((value) => value + 1)
  }

  function snoozeCurrent() {
    if (!current) return
    const atEnd = snoozeIsLast(queue.length, scope === 'due' ? 0 : index, scope)
    const entry: UndoEntry = { before: current, grade: 'good', index: scope === 'all' ? index : 0, snooze: true }
    const base: StoredSitting = sittingRef.current ?? {
      id: crypto.randomUUID(),
      scope,
      deckId,
      filterKey,
      entries: [],
    }
    const nextSitting = { ...base, scope, deckId, filterKey, entries: [...base.entries, entry] }
    sittingRef.current = nextSitting
    library.setSitting(nextSitting)
    setUndoStack(nextSitting.entries)
    setFocusId(null)
    setRevealed(false)
    if (atEnd) {
      setParked((ids) => [...ids.filter((id) => id !== current.id), current.id])
      setSnoozed((ids) => ids.filter((id) => id !== current.id))
    } else {
      setSnoozed((ids) => [...ids.filter((id) => id !== current.id), current.id])
      setParked((ids) => ids.filter((id) => id !== current.id))
    }
  }

  function openAll() {
    setScope('all')
  }

  function replayHard() {
    if (hardIds.length === 0) return
    setRecapIds(hardIds)
    setScope('all')
  }

  const deckName =
    deckId === 'all' ? (library.decks.length === 1 ? library.decks[0]?.name : '') : (library.decks.find((deck) => deck.id === deckId)?.name ?? '')
  const total = sessionTotal || (scope === 'due' ? queue.length + seen : pool.length)
  const position = !current ? total : scope === 'due' ? Math.min(seen + 1, total) : Math.min(index + 1, queue.length)
  const progress = total > 0 ? Math.max(0, Math.min(100, (position / total) * 100)) : 0
  const phase = focused
    ? 'card'
    : reviewPhase({
        poolCount: pool.length,
        queueCount: queue.length,
        seen,
        scope,
        index,
      })
  const nextDue =
    parked.length > 0
      ? snoozeHint(
          library.cards
            .filter((card) => !parked.includes(card.id) && !card.suspended && new Date(card.fsrs.due).getTime() > now.getTime())
            .map((card) => new Date(card.fsrs.due))
            .sort((a, b) => a.getTime() - b.getTime())[0] ?? null,
          now,
        )
      : reviewCountdown(library.cards, { source, deckId, scope, cardIds }, catalog, now)

  if (!library.ready) {
    return <p className="loading">正在打开书签</p>
  }

  const lastUndo = undoStack[undoStack.length - 1]
  const undoReady = canUndo(library.cards, lastUndo) && undoInView(lastUndo, pool)
  const endActions = sessionEndActions(undoReady)
  const hardWords = hardWordRows(hardIds, library.cards)

  function writeHardNotes() {
    const recap = sessionRecapLine(tally)
    let notes = loadStudyNotes(browserPrefStore())
    const groups = new Map<string, typeof hardWords>()
    for (const word of hardWords) {
      const id = noteTarget(word)
      groups.set(id, [...(groups.get(id) ?? []), word])
    }
    for (const [id, words] of groups) {
      notes = appendStudyNote(notes, id, hardNoteBlock(recap, words, id === 'other'))
    }
    saveStudyNotes(browserPrefStore(), notes)
    setNoted(true)
    if (notedTimer.current != null) window.clearTimeout(notedTimer.current)
    notedTimer.current = window.setTimeout(() => setNoted(false), 2200)
  }

  return (
    <section className="review">
      <p className="today-line">{todayLine(library.today, new Date())}</p>
      {phase !== 'complete' && (
      <>
      <div className="review-head">
        <div>
          <p className="progress-count">
          {queue.length > 0 && (sessionTotal > 0 || pool.length > 0)
            ? scope === 'due'
              ? `${Math.min(seen + 1, Math.max(sessionTotal, queue.length))} / ${Math.max(sessionTotal, queue.length)}`
              : `${Math.min(index + 1, queue.length)} / ${queue.length}`
            : ''}
          </p>
          <p className="due-today">{dueTodayLabel(pool.filter((card) => isSchedulableDue(card, now)).length)}</p>
        </div>
        <div className="scope">
          <button type="button" className={scope === 'due' ? 'scope-btn is-active' : 'scope-btn'} onClick={() => setScope('due')}>
            到期
          </button>
          <span className="scope-dot">·</span>
          <button type="button" className={scope === 'all' ? 'scope-btn is-active' : 'scope-btn'} onClick={() => setScope('all')}>
            全部
          </button>
          {library.decks.length > 1 && (
            <button
              type="button"
              className="deck-menu-toggle"
              aria-expanded={deckMenu}
              onClick={() => setDeckMenu((open) => !open)}
            >
              {reviewDeckLabel(deckId, library.decks)}
              <span className="deck-chevron" aria-hidden="true">
                ▼
              </span>
            </button>
          )}
          {library.decks.length <= 1 && deckName && <span className="deck-scope-label">{deckName}</span>}
        </div>
      </div>
      {deckMenu && library.decks.length > 1 && (
        <div className="source-row">
          {reviewDeckChoices(library.decks).map((item, index) => (
            <span key={item.id}>
              {index > 0 && <span className="scope-dot">·</span>}
              <button
                type="button"
                className={deckId === item.id ? 'scope-btn is-active' : 'scope-btn'}
                onClick={() => {
                  setDeckId(item.id)
                  setDeckMenu(false)
                }}
              >
                {item.name}
              </button>
            </span>
          ))}
        </div>
      )}
      {sources.length > 0 && (
        <div className="source-row">
          <button type="button" className={source ? 'scope-btn' : 'scope-btn is-active'} onClick={() => setSource(null)}>
            全部原稿
          </button>
          {sources.map((title) => (
            <button
              key={title}
              type="button"
              className={source === title ? 'scope-btn is-active' : 'scope-btn'}
              title={truncatedTitle(title)}
              onClick={() => setSource(title)}
            >
              {sourceTabLabel(title)}
            </button>
          ))}
        </div>
      )}
      <div className="progress-track" aria-hidden="true">
        <span className="progress-fill" style={{ width: `${progress}%` }} />
      </div>
      {phase !== 'none-due' && <div className="mode-row">
        {STUDY_MODES.map((mode, modeIndex) => (
          <span key={mode} className="mode-slot">
            {modeIndex > 0 && <span className="scope-dot">·</span>}
            <button
              type="button"
              className={studyMode === mode ? 'scope-btn is-active' : 'scope-btn'}
              onClick={() => {
                library.setStudyMode(mode)
                setRevealed(false)
              }}
            >
              {STUDY_MODE_LABEL[mode]}
            </button>
          </span>
        ))}
      </div>}
      {phase !== 'none-due' && (
        <p className="ruby-switch review-ruby">
          <span>假名</span>
          {FURIGANA_MODES.map((mode, modeIndex) => (
            <span key={mode}>
              {modeIndex > 0 && <span className="scope-dot">·</span>}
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
      )}
      <div className="review-tools">
        <p className="ruby-switch">
          <span>正面</span>
          {(['lemma', 'context'] as const).map((front, frontIndex) => (
            <span key={front}>
              {frontIndex > 0 && <span className="scope-dot">·</span>}
              <button
                type="button"
                className={speechPrefs.front === front ? 'scope-btn is-active' : 'scope-btn'}
                onClick={() => {
                  const next = saveSpeechPrefs(browserPrefStore(), { ...speechPrefs, front })
                  setSpeechPrefs(next)
                  setRevealed(false)
                }}
              >
                {reviewFrontLabel(front)}
              </button>
            </span>
          ))}
        </p>
        <p className="ruby-switch">
          <span>语速</span>
          {SPEECH_RATES.map((rate, rateIndex) => (
            <span key={rate}>
              {rateIndex > 0 && <span className="scope-dot">·</span>}
              <button
                type="button"
                className={speechPrefs.rate === rate ? 'scope-btn is-active' : 'scope-btn'}
                onClick={() => setSpeechPrefs(saveSpeechPrefs(browserPrefStore(), { ...speechPrefs, rate }))}
              >
                {speechRateLabel(rate)}
              </button>
            </span>
          ))}
        </p>
        <p className="ruby-switch voice-pick">
          <span>音色</span>
          <select
            className="quiet-select"
            aria-label="音色"
            value={voices.some((voice) => voice.voiceURI === voiceURI) ? voiceURI : ''}
            onChange={(event) => {
              const next = saveVoiceURI(browserPrefStore(), event.target.value)
              setVoiceURI(next)
              try {
                speakText(browserSpeech(), 'しおり')
              } catch {
                /* this browser has no voice */
              }
            }}
          >
            <option value="">{DEFAULT_VOICE_LABEL}</option>
            {voices.map((voice) => (
              <option key={voice.voiceURI} value={voice.voiceURI}>
                {voice.name}
              </option>
            ))}
          </select>
        </p>
        <p className="ruby-switch">
          <button
            type="button"
            className={speechPrefs.auto ? 'scope-btn is-active' : 'scope-btn'}
            onClick={() => setSpeechPrefs(saveSpeechPrefs(browserPrefStore(), { ...speechPrefs, auto: !speechPrefs.auto }))}
          >
            自动朗读
          </button>
        </p>
        <p className="ruby-switch">
          <span>顺序</span>
          {(['due', 'shuffle'] as const satisfies readonly QueueOrder[]).map((order, orderIndex) => (
            <span key={order}>
              {orderIndex > 0 && <span className="scope-dot">·</span>}
              <button
                type="button"
                className={queuePrefs.order === order ? 'scope-btn is-active' : 'scope-btn'}
                onClick={() => {
                  const next = {
                    ...queuePrefs,
                    order,
                    seed: order === 'shuffle' && queuePrefs.order !== 'shuffle' ? freshShuffleSeed() : queuePrefs.seed,
                  }
                  setQueuePrefs(saveQueuePrefs(browserPrefStore(), next))
                }}
              >
                {queueOrderLabel(order)}
              </button>
            </span>
          ))}
        </p>
        <p className="ruby-switch">
          <span>新卡</span>
          {NEW_CARD_LIMITS.map((limit, limitIndex) => (
            <span key={limit}>
              {limitIndex > 0 && <span className="scope-dot">·</span>}
              <button
                type="button"
                className={queuePrefs.newLimit === limit ? 'scope-btn is-active' : 'scope-btn'}
                onClick={() => setQueuePrefs(saveQueuePrefs(browserPrefStore(), { ...queuePrefs, newLimit: limit }))}
              >
                {newLimitLabel(limit)}
              </button>
            </span>
          ))}
        </p>
        {undoReady && (
          <button type="button" className="text-btn" onClick={undoLast}>
            撤回
          </button>
        )}
      </div>
      </>
      )}

      {phase === 'no-cards' && (
        <div className="empty-stage">
          <p className="kicker">复习</p>
          <h1 className="empty-title">还没有卡片</h1>
          <p className="empty-copy">先在阅读里点一个词，收进书签。</p>
          <button type="button" className="text-btn" onClick={() => go('/')}>
            去阅读
          </button>
        </div>
      )}

      {phase === 'none-due' && (
        <div className="empty-stage">
          <p className="kicker">到期</p>
          <h1 className="empty-title">没有要看的卡片</h1>
          <p className="empty-copy">{emptyDueCopy(nextDue, Boolean(source), deckId === 'all' && library.decks.length > 1)}</p>
          {undoReady ? (
            <div className="session-actions">
              <button type="button" className="text-btn" onClick={openAll}>
                全部过一遍
              </button>
              <button type="button" className="text-btn" onClick={undoLast}>
                撤销上一张
              </button>
            </div>
          ) : (
            <button type="button" className="text-btn" onClick={openAll}>
              全部过一遍
            </button>
          )}
        </div>
      )}

      {phase === 'complete' && (
        <div className="empty-stage session-end">
          <p className="kicker">这一遍</p>
          <h1 className="empty-title">看完了</h1>
          <p className="session-recap">{sessionRecapLine(tally)}</p>
          {hardWords.length > 0 && (
            <ul className="recap-words">
              {hardWords.map((word) => {
                const jump = readerJumpFor(word, catalog)
                const face = (
                  <>
                    <span className="jp" lang="ja">
                      {word.surface || word.lemma}
                    </span>
                    {word.reading && (
                      <span className="kana" lang="ja">
                        {word.reading}
                      </span>
                    )}
                  </>
                )
                return (
                  <li key={word.id}>
                    {jump ? (
                      <button type="button" className="recap-word" onClick={() => go(readerHref(jump))}>
                        {face}
                      </button>
                    ) : (
                      <span className="recap-word">{face}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <p className="empty-copy">{nextDue ? `下一张 ${nextDue}。` : '书签里没有更后面的安排。'}</p>
          {hardRecapCopy(hardIds.length) && (
            <p className="hard-recap">
              <span>{hardRecapCopy(hardIds.length)?.line}</span>
              <button type="button" className="text-btn" onClick={replayHard}>
                {hardRecapCopy(hardIds.length)?.action}
              </button>
              <button type="button" className={noted ? 'text-btn is-faint' : 'text-btn'} onClick={writeHardNotes}>
                {noted ? WROTE_NOTE_LABEL : WRITE_NOTE_LABEL}
              </button>
            </p>
          )}
          <div className="session-actions">
            {endActions.map((label) => (
              <button
                key={label}
                type="button"
                className="text-btn"
                onClick={label === '回到阅读' ? () => go('/') : undoLast}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'card' && current && (
        <div className="review-stage">
          <CardFace
            card={current}
            mode={studyMode}
            revealed={revealed}
            furigana={library.furigana}
            saved={savedLemmas(library.cards, current.deckId)}
            known={known}
            userDictionary={library.userDictionary}
            front={speechPrefs.front}
            tokenizer={tokenizer}
            onReveal={() => setRevealed(true)}
            onReplay={() => {
              const text = autoSpeechText(speechPrefs.front, false, {
                lemma: current.lemma,
                reading: current.reading,
                sentence: shownSentence,
              })
              try {
                speakText(browserSpeech(voiceForShown(current)), text)
              } catch {
                /* no voice in this browser */
              }
            }}
            scripts={catalog}
            display={shownExample && cycle.id === current.id && !shownExample.origin ? shownExample : null}
            canCycle={showCycle(turns)}
            onCycle={cycleSentence}
            onOpenSource={() => {
              const jump = readerJumpFor(shownCard(current, shownExample, cycle.id), catalog)
              if (jump) go(readerHref(jump))
            }}
            onReturn={() => {
              const href = returnToScriptHref(shownCard(current, shownExample, cycle.id), catalog)
              if (href) go(href)
            }}
            onNextExample={
              nextExampleIndex(current) >= 0
                ? () => library.selectExample(current.id, nextExampleIndex(current))
                : undefined
            }
            onSuspend={() => library.setSuspended(current.id, !current.suspended)}
            onRemoveExample={(index) => library.removeExample(current.id, index)}
            onEditingChange={setCardEditing}
            editPulse={editPulse}
            onSaveEdits={(edits) => library.updateCard(current.id, edits)}
            onSnooze={snoozeCurrent}
          />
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
          <p className="hint">{REVIEW_HINT}</p>
        </div>
      )}
    </section>
  )
}

function shownCard(card: KnowledgeCard, shown: CycleExample | undefined, cycleId: string): KnowledgeCard {
  if (!shown || shown.origin || cycleId !== card.id) return card
  return {
    ...card,
    sentence: shown.text,
    speaker: shown.speaker,
    scriptId: shown.scriptId || card.scriptId,
    scriptTitle: shown.title || card.scriptTitle,
    lineIndex: shown.line >= 0 ? shown.line : card.lineIndex,
  }
}

function DictationRow({ card }: { card: KnowledgeCard }) {
  const [draft, setDraft] = useState('')
  const [verdict, setVerdict] = useState<'' | '答对' | '再看一看'>('')
  useEffect(() => {
    setDraft('')
    setVerdict('')
  }, [card.id])
  function check() {
    setVerdict(answerMatches(draft, [card.lemma, card.surface ?? '', card.reading]) ? '答对' : '再看一看')
  }
  return (
    <form
      className="dictation"
      onSubmit={(event) => {
        event.preventDefault()
        check()
      }}
    >
      <label className="dictation-field">
        <span>默写</span>
        <input
          className="quiet-input jp"
          lang="ja"
          aria-label="默写"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
            setVerdict('')
          }}
        />
      </label>
      <button type="submit" className="text-btn">
        对一下
      </button>
      {verdict && <span className={verdict === '答对' ? 'dictation-note is-yes' : 'dictation-note'}>{verdict}</span>}
    </form>
  )
}

function CardFace({
  card,
  mode,
  revealed,
  furigana,
  saved,
  known,
  userDictionary = [],
  front,
  tokenizer,
  onReveal,
  onReplay,
  onOpenSource,
  onReturn,
  onNextExample,
  onSuspend,
  onRemoveExample,
  onEditingChange,
  editPulse = 0,
  onSaveEdits,
  onSnooze,
  scripts,
  display = null,
  canCycle = false,
  onCycle,
}: {
  card: KnowledgeCard
  mode: StudyMode
  revealed: boolean
  furigana: 'all' | 'new' | 'off'
  saved: ReadonlySet<string>
  known: ReadonlySet<string>
  userDictionary?: readonly UserDictEntry[]
  front: ReviewFront
  tokenizer: TokenizerLike | null
  onReveal: () => void
  onReplay?: () => void
  onOpenSource?: () => void
  onReturn?: () => void
  onNextExample?: () => void
  onSuspend?: () => void
  onRemoveExample?: (index: number) => void
  onEditingChange?: (editing: boolean) => void
  editPulse?: number
  onSaveEdits?: (edits: CardEdits) => void
  onSnooze?: () => void
  scripts: ScriptRef[]
  display?: CycleExample | null
  canCycle?: boolean
  onCycle?: () => void
}) {
  const view = display
    ? {
        ...card,
        sentence: display.text,
        speaker: display.speaker,
        scriptId: display.scriptId || card.scriptId,
        scriptTitle: display.title || card.scriptTitle,
        lineIndex: display.line >= 0 ? display.line : card.lineIndex,
      }
    : card
  const sentence = display?.text || reviewSentence(card)
  const contextFront = shownFront(front, sentence) === 'context' && !revealed
  const plan = facePlan(mode, revealed)
  const tokens: AnalyzedToken[] = tokenizer
    ? applyUserReadings(analyzeLine((text) => tokenizer.tokenize(text), sentence), userDictionary)
    : []
  const meta = sourceLine(manuscriptTitle(view, scripts), view.speaker)
  const slowText = autoSpeechText(front, revealed, { lemma: card.lemma, reading: card.reading, sentence })
  const slowVoice = voiceForReview(loadCharacterVoices(browserPrefStore()), {
    speaker: view.speaker,
    scriptId: view.scriptId,
    sentence,
  })
  const cycleButton = canCycle && onCycle && (
    <button type="button" className="text-btn" onClick={onCycle}>
      {CYCLE_LABEL}
    </button>
  )
  const span = card.kind === 'word' ? clozeSpan(sentence, { lemma: card.lemma, surface: card.surface }) : null
  const cloze = span && <PhraseText text={sentence} blank={span} />
  const sourceJump = readerJumpFor(view, scripts)
  const returnHref = returnToScriptHref(view, scripts)
  const examples = listedExamples(card)
  const dropIndex = examples.findIndex((item) => item.sentence === sentence)
  const dropPrompt = exampleRemovePrompt(examples.length)
  const speech = reviewSpeechControls(mode, revealed)
  const surfaceLabel = revealed ? cardSurfaceLabel(card) : null
  const [confirmDrop, setConfirmDrop] = useState(false)
  const [editing, setEditing] = useState(false)
  const seenEdit = useRef(0)
  const usageLine =
    revealed && !editing && card.kind === 'word' ? reviewBackUsage(tokens, card.lemma, card.surface) : null
  const [aiOpen, setAiOpen] = useState(false)
  const [aiPending, setAiPending] = useState(false)
  const [aiNote, setAiNote] = useState<string | null>(null)
  const [aiSections, setAiSections] = useState<AiSections | null>(null)
  const [aiPlain, setAiPlain] = useState<string | null>(null)
  const aiCache = useRef(loadExplainCache(browserStore()))
  useEffect(() => {
    setConfirmDrop(false)
    setEditing(false)
    setAiOpen(false)
    setAiPending(false)
    setAiNote(null)
    setAiSections(null)
    setAiPlain(null)
    onEditingChange?.(false)
  }, [card.id, sentence])
  useEffect(() => {
    if (!editPulse || editPulse === seenEdit.current || !revealed || !onSaveEdits) return
    seenEdit.current = editPulse
    setEditing((value) => {
      const next = !value
      onEditingChange?.(next)
      return next
    })
  }, [editPulse, revealed, onSaveEdits])
  function explainCard() {
    const saved = loadAiSettings(browserStore())
    const settings = resolveAiSettings(saved, {
      apiKey: import.meta.env.VITE_LLM_API_KEY,
      baseUrl: import.meta.env.VITE_LLM_BASE_URL,
      model: import.meta.env.VITE_LLM_MODEL,
    })
    if (!settings) {
      setAiOpen(true)
      setAiPending(false)
      setAiSections(null)
      setAiPlain(null)
      setAiNote('先在阅读页的「AI 接口」里配好模型。')
      return
    }
    const script = scripts.find((item) => item.id === card.scriptId)
    const lines = (script?.lines ?? []).map((line) => {
      const full = line as { type?: string; speaker?: string; text: string }
      return { speaker: full.type === 'speech' ? (full.speaker ?? '') : '', text: full.text }
    })
    const index = lines.length > 0 ? Math.min(card.lineIndex ?? 0, lines.length - 1) : 0
    const context = lines.length
      ? dialogueContext(lines, index)
      : { before: [], current: { speaker: card.speaker, text: sentence }, after: [] }
    const surface = card.surface || card.lemma
    const key = explanationCacheKey(card.scriptId || card.id, card.lineIndex ?? 0, surface, settings.model)
    const cached = readExplainCache(aiCache.current, key)
    const apply = (parsed: ReturnType<typeof parseAiExplanation>) => {
      setAiOpen(true)
      setAiPending(false)
      setAiNote(null)
      setAiPlain(parsed.kind === 'plain' ? parsed.text : null)
      setAiSections(parsed.kind === 'sections' ? parsed.sections : null)
    }
    if (cached) {
      apply(cached.parsed)
      return
    }
    setAiOpen(true)
    setAiPending(true)
    setAiNote(null)
    setAiSections(null)
    setAiPlain(null)
    const messages = buildExplainMessages({
      surface,
      lemma: card.lemma,
      reading: card.reading,
      pos: '词',
      before: context.before,
      current: context.current.text ? context.current : { speaker: card.speaker, text: sentence },
      after: context.after,
    })
    void completeChat(settings, messages).then((result) => {
      if (!result.ok || !result.content) {
        setAiPending(false)
        setAiSections(null)
        setAiPlain(null)
        setAiNote(result.ok ? '没有读到讲解。' : result.message)
        return
      }
      const parsed = parseAiExplanation(result.content)
      if (parsed.kind === 'plain' && !parsed.text) {
        setAiPending(false)
        setAiNote('没有读到讲解。')
        return
      }
      writeExplainCache(aiCache.current, key, parsed, new Date().toISOString())
      saveExplainCache(browserStore(), aiCache.current)
      apply(parsed)
    })
  }

  const sentenceNode =
    revealed && tokens.length > 0 ? (
      <RubyLine tokens={tokens} selected={null} saved={saved} known={known} furigana={furigana} onSelect={() => undefined} />
    ) : (
      sentence
    )

  if (listeningFace(mode, revealed)) {
    return (
      <article className="review-card is-listening">
        <p className="card-kicker">听音</p>
        {meta && <p className="listen-source">{meta}</p>}
        <button type="button" className="text-btn listen-again" onClick={() => onReplay?.()}>
          {LISTEN_AGAIN}
        </button>
        <SlowReplay text={slowText} voiceURI={slowVoice} />
        <DictationRow card={card} />
        <div className="card-actions">
          {onSnooze && (
            <button type="button" className="text-btn card-source" onClick={onSnooze}>
              稍后再看
            </button>
          )}
          <button type="button" className="reveal" onClick={onReveal}>
            显示答案
          </button>
        </div>
      </article>
    )
  }

  if (contextFront) {
    const pieces = contextPieces(sentence, span)
    return (
      <article className="review-card">
        <p className="card-kicker">{reviewFrontLabel('context')}</p>
        <div className="card-sentence is-hero jp" lang="ja">
          {pieces.map((piece, pieceIndex) =>
            piece.marked ? (
              <span key={pieceIndex} className="context-mark">
                {piece.text}
              </span>
            ) : (
              <span key={pieceIndex}>{piece.text}</span>
            ),
          )}
        </div>
        {sentence.trim() && (
          <div className="speak-line">
            <SpeakButton text={tokens.length > 0 ? sentenceReading(tokens) : sentence} label="读这句" voiceURI={slowVoice} />
            <SlowReplay text={sentence} voiceURI={slowVoice} />
            {cycleButton}
          </div>
        )}
        {!revealed && <DictationRow card={card} />}
        <div className="card-actions">
          {onReturn && returnHref && (
            <button type="button" className="text-btn card-source" onClick={onReturn}>
              回到此稿
            </button>
          )}
          {onOpenSource && sourceJump && (
            <button type="button" className="text-btn card-source" onClick={onOpenSource}>
              查看原句
            </button>
          )}
          {onSnooze && (
            <button type="button" className="text-btn card-source" onClick={onSnooze}>
              稍后再看
            </button>
          )}
          <button type="button" className="reveal" onClick={onReveal}>
            显示答案
          </button>
        </div>
      </article>
    )
  }

  return (
    <article className="review-card">
      <p className="card-kicker">{front === 'context' ? reviewFrontLabel('context') : STUDY_MODE_LABEL[mode]}</p>
      {plan.lemma && card.kind !== 'sentence' && (
        <div className="headword card-headword">
          <h1 className="card-lemma jp" lang="ja">
            {card.lemma}
          </h1>
          {speech.word && <SpeakButton text={readingSpeech(card.reading, card.lemma)} label="朗读" voiceURI={slowVoice} />}
          {speech.word && !speech.sentence && <SlowReplay text={slowText} voiceURI={slowVoice} />}
        </div>
      )}
      {plan.reading && (
        <p className="card-reading kana" lang="ja">
          {card.reading}
        </p>
      )}
      {!revealed && (mode === 'gloss' || mode === 'context') && <DictationRow card={card} />}
      {surfaceLabel && <p className="card-surface">{surfaceLabel}</p>}
      {revealed && editing && onSaveEdits ? (
        <CardEdit
          card={card}
          onSave={(edits) => {
            onSaveEdits(edits)
            setEditing(false)
            onEditingChange?.(false)
          }}
          onCancel={() => {
            setEditing(false)
            onEditingChange?.(false)
          }}
        />
      ) : (
        <>
          {plan.meaning && <p className="card-meaning">{card.meaning}</p>}
          {reviewBackNote(card, revealed) && <p className="card-note">{reviewBackNote(card, revealed)}</p>}
          {usageLine && <p className="card-usage">{usageLine}</p>}
        </>
      )}
      {plan.cloze && (
        <div className={plan.lemma && card.kind !== 'sentence' ? 'card-sentence jp' : 'card-sentence is-hero jp'} lang="ja">
          {card.kind === 'sentence' ? (
            sentence
          ) : tokens.length > 0 ? (
            <RubyLine
              tokens={tokens}
              selected={null}
              saved={saved}
              known={known}
              furigana={furigana}
              blank={span}
              onSelect={() => undefined}
            />
          ) : (
            cloze || sentence
          )}
        </div>
      )}
      {plan.lemma && card.kind === 'sentence' && !plan.cloze && !plan.sentence && (
        <h1 className="card-lemma jp is-sentence" lang="ja">
          {sentence}
        </h1>
      )}
      {plan.sentence && (
        <div className="card-sentence jp" lang="ja">
          {sentenceNode}
        </div>
      )}
      {speech.sentence && sentence.trim() && (
        <div className="speak-line">
          <SpeakButton
            text={
              tokens.length > 0
                ? sentenceReading(tokens)
                : readingSpeech(
                    listedExamples(card).find((item) => item.sentence === sentence)?.sentenceReading ?? '',
                    sentence,
                  )
            }
            label="读这句"
            voiceURI={slowVoice}
          />
          <SlowReplay text={sentence} voiceURI={slowVoice} />
          {(revealed || mode === 'context') && cycleButton}
          {revealed && (
            <button type="button" className="text-btn" onClick={explainCard}>
              AI 讲解
            </button>
          )}
        </div>
      )}
      {(revealed || mode === 'context') && sentence.trim() && !speech.sentence && (
        <div className="speak-line">
          <SlowReplay text={sentence} voiceURI={slowVoice} />
          {cycleButton}
        </div>
      )}
      {revealed && card.explanation && !editing && (
        <p className="card-explain">{explanationWithMeaning(card.explanation, card.meaning)}</p>
      )}
      {revealed && aiOpen && (
        <div className="review-ai">
          {aiPending && <p className="ai-note">正在生成语境讲解…</p>}
          {aiNote && <p className="ai-note">{aiNote}</p>}
          {aiSections && (
            <div className="ai-sections">
              {aiSections.gloss && (
                <section>
                  <h3>语境释义</h3>
                  <p>{aiSections.gloss}</p>
                </section>
              )}
              {aiSections.sense && (
                <section>
                  <h3>句意与语气</h3>
                  <p>{aiSections.sense}</p>
                </section>
              )}
              {aiSections.grammar && (
                <section>
                  <h3>语法拆解</h3>
                  <p>{aiSections.grammar}</p>
                </section>
              )}
            </div>
          )}
          {aiPlain && !aiSections && <p className="ai-note">{aiPlain}</p>}
        </div>
      )}
      {meta && <p className="card-meta">{meta}</p>}
      {(onOpenSource && sourceJump) || (onReturn && returnHref) || onSuspend || onSnooze || !revealed ? (
        <div className="card-actions">
          {onReturn && returnHref && (
            <button type="button" className="text-btn card-source" onClick={onReturn}>
              回到此稿
            </button>
          )}
          {onOpenSource && sourceJump && (
            <button type="button" className="text-btn card-source" onClick={onOpenSource}>
              查看原句
            </button>
          )}
          {revealed && onNextExample && examples.length > 1 && (
            <button type="button" className="text-btn card-source" onClick={onNextExample}>
              另一例
            </button>
          )}
          {revealed && dropPrompt && dropIndex >= 0 && onRemoveExample && !confirmDrop && (
            <button type="button" className="text-btn card-source" onClick={() => setConfirmDrop(true)}>
              移出此句
            </button>
          )}
          {onSnooze && (
            <button type="button" className="text-btn card-source" onClick={onSnooze}>
              稍后再看
            </button>
          )}
          {revealed && onSuspend && (
            <button type="button" className="text-btn card-source" onClick={onSuspend}>
              {card.suspended ? '恢复' : '搁置'}
            </button>
          )}
          {revealed && onSaveEdits && !editing && (
            <button
              type="button"
              className="text-btn card-source"
              onClick={() => {
                setEditing(true)
                onEditingChange?.(true)
              }}
            >
              改卡
            </button>
          )}
          {!revealed && (
            <button type="button" className="reveal" onClick={onReveal}>
              显示答案
            </button>
          )}
        </div>
      ) : null}
      {revealed && confirmDrop && dropPrompt && onRemoveExample && dropIndex >= 0 && (
        <div className="session-actions">
          <span className="note-line deck-confirm">{dropPrompt}</span>
          <button type="button" className="text-btn" onClick={() => onRemoveExample(dropIndex)}>
            移出
          </button>
          <button type="button" className="text-btn" onClick={() => setConfirmDrop(false)}>
            取消
          </button>
        </div>
      )}
    </article>
  )
}

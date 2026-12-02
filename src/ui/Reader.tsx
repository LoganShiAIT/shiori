import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { batchLabel, contentSpots, deckWord, dueHint, firstClickableToken, focusEscape, glossPrimaryLabel, moveSelection, planBatch, READER_HINT, readerKeyAction, savedLemmas, stepLine } from '../lib/deckActions.ts'
import { isMasteredLemma, knownButtonLabel, knownLemma, knownLemmas, knownStatusLine } from '../lib/known.ts'
import { explainLocally, glossLine } from '../lib/explain.ts'
import { FURIGANA_LABEL, FURIGANA_MODES } from '../lib/furiganaMode.ts'
import { prefersReducedMotion, scrollBehavior, showResumeFlash } from '../lib/motion.ts'
import { browserPrefStore } from '../lib/reviewPrefs.ts'
import { READER_SIZE_LABEL, READER_SIZES, loadReaderSize, saveReaderSize, type ReaderSize } from '../lib/readerSize.ts'
import {
  WRITING_MODE_LABEL,
  WRITING_MODES,
  loadWritingMode,
  saveWritingMode,
  writingModeAttribute,
  writingModeClass,
  type WritingMode,
} from '../lib/writingMode.ts'
import {
  elsewhereLabel,
  elsewhereMoreLabel,
  otherManuscriptLabel,
  otherManuscriptMoreLabel,
  otherManuscripts,
  otherOccurrences,
  visibleOccurrences,
} from '../lib/occurrences.ts'
import {
  SEARCH_MISS,
  SEARCH_REACH_LABEL,
  SEARCH_REACHES,
  searchAllManuscripts,
  searchMoreLabel,
  visibleSearchHits,
  type SearchReach,
} from '../lib/globalSearch.ts'
import { cardsForNote, masteryCounts, masteryLabel, studyNoteFilename, studyNoteMarkdown } from '../lib/studyNote.ts'
import { journalForExport, loadStudyNotes } from '../lib/studyJournal.ts'
import { loadMarkUnknown, markUnknownClass, saveMarkUnknown } from '../lib/markUnknown.ts'
import { phraseSlice } from '../lib/phrase.ts'
import { chapterMarks, chapterTocLabel } from '../lib/chapters.ts'
import { glossToggleLabel, loadScriptGlosses, saveScriptGlosses, showReference } from '../lib/bilingualSrt.ts'
import { referenceGlosses } from '../lib/parseScript.ts'
import {
  loadLastSentences,
  loadPins,
  orderManuscripts,
  pinLabel,
  progressLabel,
  rememberSentence,
  saveLastSentences,
  savePins,
  showLastSentence,
  togglePin,
} from '../lib/manuscriptPlace.ts'
import type { ReadPhase } from '../lib/continuousRead.ts'
import {
  advanceRead,
  audibleIndexes,
  readControls,
  resumeLine,
  readOrder,
  readProgress,
  readStart,
} from '../lib/continuousRead.ts'
import {
  BOOKMARK_EMPTY,
  LINE_SCOPES,
  LINE_SCOPE_LABEL,
  bookmarkLines,
  bookmarkScopeLabel,
  filterActive,
  filterCountLabel,
  filterManuscript,
  filterMissLabel,
  lineHasFreshWord,
  type LineScope,
  forgetLine,
  latestBookmark,
  loadMarks,
  manuscriptSpeakers,
  resumeLabel,
  saveMarks,
  toggleMark,
} from '../lib/reading.ts'
import { headerClearance, selectionScrollY } from '../lib/scroll.ts'
import {
  EMPTY_LIVE_FEED,
  appendLiveScript,
  decodeGameLog,
  fileImportFailure,
  liveLineKey,
  manualLiveMessage,
  titleFromFilename,
  ingestLiveText,
} from '../lib/gameImport.ts'
import { parseScript } from '../lib/parseScript.ts'
import {
  PASTE_TITLE,
  pasteFailureMessage,
  pasteScriptFrom,
  editingPasteId,
  pasteTabLabel,
  restoreReaderPlace,
  reviewThisScriptHref,
  scriptDisplayTitle,
  downloadUtf8,
  exportScriptText,
  nextScriptTitle,
  scriptRemovePrompt,
  scriptTitleFull,
  sourceTabLabel,
  truncatedTitle,
  withReaderPlace,
  type ReaderPlace,
  type StoredScript,
} from '../lib/paste.ts'
import type { ScriptLine } from '../lib/parseScript.ts'
import {
  aiFailureNote,
  browserStore,
  buildExplainMessages,
  completeChat,
  dialogueContext,
  dropExplainCache,
  explanationCacheKey,
  loadAiSettings,
  loadExplainCache,
  prefillMeaning,
  readExplainCache,
  resolveAiSettings,
  saveAiSettings,
  saveExplainCache,
  parseAiExplanation,
  writeExplainCache,
  type AiSections,
  type AiSettings,
  type ParsedExplanation,
} from '../lib/aiExplain.ts'
import { browserClipboard } from '../lib/ports.ts'
import { browserSpeech, haltSpeech, readingSpeech, speakText } from '../lib/speech.ts'
import {
  NO_JA_VOICES,
  VOICE_CAST_LABEL,
  assignCharacterVoice,
  assignedVoice,
  loadCharacterVoices,
  saveCharacterVoices,
} from '../lib/characterVoices.ts'
import { DEFAULT_VOICE_LABEL, listJapaneseVoices, type VoiceOption } from '../lib/voice.ts'
import { analyzeLine, posLabel, sentenceReading, type AnalyzedToken } from '../lib/tokens.ts'
import { DICT_REMOVE, DICT_STATUS, applyUserReadings, dictionarySaveLabel, entryTerm, preferredGloss } from '../lib/userDict.ts'
import {
  TRANSLATE_HIDE,
  TRANSLATE_OPEN,
  TRANSLATE_PENDING,
  TRANSLATE_RETRY,
  TRANSLATE_UNCONFIGURED,
  sentenceCardMeaning,
  translateButtonLabel,
  translateSentence,
  translationCacheKey,
} from '../lib/sentenceTranslate.ts'
import {
  indexVocabulary,
  listedVocab,
  unknownCount,
  vocabAddLabel,
  vocabCardDraft,
  vocabEmptyLabel,
  vocabJumpTarget,
  vocabTsv,
  vocabViewLabel,
  type VocabScope,
} from '../lib/vocabIndex.ts'
import { lookupToken } from '../lib/dictionary.ts'
import { morphologyFor } from '../lib/morphology.ts'
import { useLibrary } from '../state/library.tsx'
import { AiSettingsPanel } from './AiSettings.tsx'
import { ScreenshotImport } from './ScreenshotImport.tsx'
import { CardEdit } from './CardEdit.tsx'
import { GameHookPanel } from './GameHook.tsx'
import { PhraseText } from './Phrase.tsx'
import { RubyLine } from './Ruby.tsx'
import { SlowReplay, SpeakButton } from './Speak.tsx'
import { useTokenizer } from './useTokenizer.ts'

type SourceId = string

function lineText(line: ScriptLine): string {
  return line.text
}

export function Reader({ go, onHelp }: { go: (to: string) => void; onHelp?: () => void }) {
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
  const [aiOpen, setAiOpen] = useState(false)
  const [shotOpen, setShotOpen] = useState(false)
  const [aiSaved, setAiSaved] = useState<AiSettings | null>(null)
  const [aiReady, setAiReady] = useState(false)
  const [aiNote, setAiNote] = useState<string | null>(null)
  const [aiSections, setAiSections] = useState<AiSections | null>(null)
  const [aiPlain, setAiPlain] = useState<string | null>(null)
  const [aiGloss, setAiGloss] = useState<string | null>(null)
  const [retell, setRetell] = useState(0)
  const aiCache = useRef(new Map<string, { parsed: ParsedExplanation; at: string }>())
  const meaningRef = useRef<string | null>(null)
  const aiLoaded = useRef(false)
  const [editingCard, setEditingCard] = useState(false)
  const [pendingFields, setPendingFields] = useState<CardEdits | null>(null)
  const [dropExample, setDropExample] = useState<number | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [find, setFind] = useState('')
  const [findReach, setFindReach] = useState<SearchReach>('script')
  const [searchMore, setSearchMore] = useState(false)
  const [speaker, setSpeaker] = useState<string | null>(null)
  const [lineScope, setLineScope] = useState<LineScope>('all')
  const [marks, setMarks] = useState(() => loadMarks(browserPrefStore()))
  const [flash, setFlash] = useState<{ line: number; at: number } | null>(null)
  const [hitList, setHitList] = useState<{ key: string; open: boolean }>({ key: '', open: false })
  const [foreignList, setForeignList] = useState<{ key: string; open: boolean }>({ key: '', open: false })
  const [readingLine, setReadingLine] = useState<number | null>(null)
  const [readPhase, setReadPhase] = useState<ReadPhase>('idle')
  const [tocOpen, setTocOpen] = useState(false)
  const [revealAll, setRevealAll] = useState(false)
  const [focus, setFocus] = useState(false)
  const [pins, setPins] = useState(() => loadPins(browserPrefStore()))
  const [lastSentences, setLastSentences] = useState(() => loadLastSentences(browserPrefStore()))
  const [castOpen, setCastOpen] = useState(false)
  const [cast, setCast] = useState(() => loadCharacterVoices(browserPrefStore()))
  const [jaVoices, setJaVoices] = useState<VoiceOption[]>(() => listJapaneseVoices())
  const readPin = useRef<number | null>(null)
  const [readerSize, setReaderSize] = useState<ReaderSize>(() => loadReaderSize(browserPrefStore()))
  const [writing, setWriting] = useState<WritingMode>(() => loadWritingMode(browserPrefStore()))
  const [markUnknown, setMarkUnknown] = useState(() => loadMarkUnknown(browserPrefStore()))
  const [phrase, setPhrase] = useState<{ line: number; text: string; reading: string } | null>(null)
  const [phraseReading, setPhraseReading] = useState('')
  const [phraseMeaning, setPhraseMeaning] = useState('')
  const [phraseNote, setPhraseNote] = useState('')
  const [phraseAi, setPhraseAi] = useState<string | null>(null)
  const [phraseAiNote, setPhraseAiNote] = useState<string | null>(null)
  const suppressTokenClick = useRef(false)
  const linesBox = useRef<HTMLDivElement>(null)
  const [renaming, setRenaming] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [vocabOpen, setVocabOpen] = useState(false)
  const [vocabScope, setVocabScope] = useState<VocabScope>('new')
  const [lineTranslations, setLineTranslations] = useState<
    Record<string, { text: string; hidden: boolean; error: string | null; pending: boolean; unconfigured: boolean }>
  >({})
  const readSession = useRef(0)
  const readQueue = useRef<number[]>([])
  const readOffset = useRef(-1)
  const [hookOpen, setHookOpen] = useState(false)
  const [liveSessionId, setLiveSessionId] = useState<string | null>(null)
  const places = useRef(new Map<string, ReaderPlace>())
  const gameFileRef = useRef<HTMLInputElement>(null)
  const feedRef = useRef(EMPTY_LIVE_FEED)
  const liveScriptRef = useRef<StoredScript | null>(null)
  const liveIdRef = useRef<string | null>(null)
  const sanitizeRef = useRef(false)
  const followTail = useRef(false)
  const sourceRef = useRef(source)
  const ingestRef = useRef<(raw: string, manual: boolean) => string | null>(() => null)
  const onLiveText = useCallback((raw: string, manual: boolean) => ingestRef.current(raw, manual), [])
  const onSanitize = useCallback((value: boolean) => {
    sanitizeRef.current = value
  }, [])
  const onOpenHook = useCallback(() => setHookOpen(true), [])

  useEffect(() => {
    sourceRef.current = source
  }, [source])

  const sample: SampleScript | undefined = SAMPLES.find((item) => item.id === source)
  const savedScript: StoredScript | undefined = library.scripts.find((item) => item.id === source)
  const lines = useMemo(() => sample?.lines ?? savedScript?.lines ?? [], [sample, savedScript])
  const manuscriptTabs = useMemo(() => {
    const items = [
      ...SAMPLES.map((item) => ({ id: item.id, kind: 'sample' as const, sample: item })),
      ...library.scripts.map((item) => ({ id: item.id, kind: 'saved' as const, script: item })),
    ]
    return orderManuscripts(items, pins)
  }, [library.scripts, pins])
  const chapters = useMemo(() => chapterMarks(lines), [lines])
  const showEditor = source === 'paste' || editing
  useEffect(() => {
    const box = linesBox.current
    if (!box || writing !== 'vertical') return
    function onWheel(event: WheelEvent) {
      if (!box || box.scrollWidth <= box.clientWidth + 1) return
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      event.preventDefault()
      box.scrollLeft += event.deltaY
    }
    box.addEventListener('wheel', onWheel, { passive: false })
    return () => box.removeEventListener('wheel', onWheel)
  }, [writing, showEditor, vocabOpen, lines])

  useEffect(() => {
    if (!savedScript) return
    setPasteName(savedScript.title === PASTE_TITLE ? '' : savedScript.title)
  }, [savedScript])

  const manuscriptCorpus = useMemo(() => {
    if (!tokenizer) return []
    const books = [
      ...SAMPLES.map((item) => ({ id: item.id, title: item.title, lines: item.lines })),
      ...library.scripts.map((item) => ({ id: item.id, title: item.title, lines: item.lines })),
    ]
    return books.map((book) => ({
      id: book.id,
      title: book.title,
      lines: book.lines.map((line) => ({
        text: line.text,
        speaker: line.type === 'speech' ? line.speaker : '',
      })),
      tokens: book.lines.map((line) =>
        applyUserReadings(analyzeLine((text) => tokenizer.tokenize(text), line.text), library.userDictionary).map((token) => ({
          lemma: token.lemma,
          surface: token.surface,
          reading: token.reading,
        })),
      ),
    }))
  }, [tokenizer, library.scripts, library.userDictionary])

  const analyzed = useMemo(() => {
    if (!tokenizer) return lines.map(() => [] as AnalyzedToken[])
    return lines.map((line) =>
      applyUserReadings(analyzeLine((text) => tokenizer.tokenize(text), lineText(line)), library.userDictionary),
    )
  }, [tokenizer, lines, library.userDictionary])
  const scriptKey = sample?.id ?? savedScript?.id ?? null
  useEffect(() => {
    setVocabOpen(false)
    setRenaming(false)
    setLineTranslations({})
  }, [scriptKey])
  const speakers = useMemo(() => manuscriptSpeakers(lines), [lines])
  const known = useMemo(() => knownLemmas(library.knownWords, library.cards), [library.knownWords, library.cards])
  const savedMarks = bookmarkLines(marks, scriptKey, lines.length)
  const bookmarked = latestBookmark(marks, scriptKey, lines.length)
  const fresh = useMemo(() => analyzed.map((tokens) => lineHasFreshWord(tokens, known)), [analyzed, known])
  const visibleIndexes = useMemo(
    () => filterManuscript(lines, findReach === 'all' ? '' : find, speaker, lineScope, savedMarks, fresh),
    [lines, find, findReach, speaker, lineScope, savedMarks, fresh],
  )
  const visibleSet = useMemo(() => new Set(visibleIndexes), [visibleIndexes])
  const progressText = !showEditor ? progressLabel(scriptKey ? lastSentences[scriptKey] : undefined, visibleIndexes) : null
  const finding = findReach === 'script' && filterActive(find, speaker, lineScope)
  const searchLines = useMemo(
    () =>
      manuscriptCorpus.flatMap((book) => {
        const glosses = loadScriptGlosses(browserPrefStore(), book.id)
        return book.lines.map((line, index) => ({
          scriptId: book.id,
          title: book.title,
          line: index,
          speaker: line.speaker ?? '',
          text: line.text,
          reading: (book.tokens[index] ?? []).map((token) => token.reading).filter(Boolean).join(''),
          translation:
            glosses.find((gloss) => gloss.index === index && gloss.text === line.text)?.translation ??
            glosses.find((gloss) => gloss.text === line.text)?.translation ??
            '',
        }))
      }),
    [manuscriptCorpus],
  )
  const globalHits = useMemo(
    () => (findReach === 'all' ? searchAllManuscripts(searchLines, find) : []),
    [findReach, searchLines, find],
  )
  const shownGlobal = visibleSearchHits(globalHits, searchMore)
  const findMiss =
    findReach === 'all'
      ? find.trim() && globalHits.length === 0
        ? SEARCH_MISS
        : null
      : lineScope === 'mark' && savedMarks.length === 0
        ? BOOKMARK_EMPTY
        : filterMissLabel(visibleIndexes.length, finding)
  const audible = useMemo(() => audibleIndexes(lines, visibleIndexes), [lines, visibleIndexes])
  const linesRef = useRef(lines)
  linesRef.current = lines
  const castRef = useRef(cast)
  castRef.current = cast
  const scriptKeyRef = useRef(scriptKey)
  scriptKeyRef.current = scriptKey
  const holdScroll = useRef(false)

  function toggleBookmark(line: number) {
    if (!scriptKey) return
    const next = toggleMark(marks, scriptKey, line)
    setMarks(next)
    saveMarks(browserPrefStore(), next)
  }

  function selectToken(line: number, token: number) {
    if (suppressTokenClick.current) {
      suppressTokenClick.current = false
      return
    }
    setPhrase(null)
    if (readPhase !== 'idle') readPin.current = line
    setSelected({ line, token })
  }

  function capturePhrase() {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return
    const range = selection.getRangeAt(0)
    const startNode = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement
    const endNode = range.endContainer instanceof Element ? range.endContainer : range.endContainer.parentElement
    const line = startNode?.closest<HTMLElement>('[data-line]')
    if (!line || line !== endNode?.closest('[data-line]')) return
    const ruby = line.querySelector('.ruby-line')
    if (!ruby || !ruby.contains(range.startContainer) || !ruby.contains(range.endContainer)) return
    const index = Number(line.dataset.line)
    const tokens = analyzed[index] ?? []
    const fragment = range.cloneContents()
    fragment.querySelectorAll('rt').forEach((node) => node.remove())
    const picked = (fragment.textContent ?? '').replace(/\s+/g, '').normalize('NFC')
    const plain = tokens.map((token) => token.surface).join('')
    const at = plain.indexOf(picked)
    if (!picked || at < 0) return
    const slice = phraseSlice(tokens, at, at + picked.length)
    if (!slice) return
    suppressTokenClick.current = true
    setSelected(null)
    setPhrase({ line: index, text: slice.text, reading: slice.reading })
    setPhraseReading(slice.reading)
    setPhraseMeaning('')
    setPhraseNote('')
    setPhraseAi(null)
    setPhraseAiNote(null)
  }

  function resume(line: number) {
    setFind('')
    setSpeaker(null)
    setFlash({ line, at: Date.now() })
  }

  function openOccurrence(line: number) {
    stopContinuous()
    setFind('')
    setSpeaker(null)
    setFlash({ line, at: Date.now() })
  }

  function openManuscriptHit(scriptId: string, line: number, lemma: string) {
    stopContinuous()
    setVocabOpen(false)
    setTocOpen(false)
    setLineScope('all')
    setFind('')
    setSpeaker(null)
    if (scriptId !== source) chooseSource(scriptId)
    setJump({ line, lemma, scriptId })
    setFlash({ line, at: Date.now() })
  }

  function clearBookmark() {
    if (!scriptKey) return
    const next = forgetLine(marks, scriptKey)
    setMarks(next)
    saveMarks(browserPrefStore(), next)
  }

  function openVocabWord(row: (typeof vocab)[number]) {
    const target = vocabJumpTarget(row)
    stopContinuous()
    setVocabOpen(false)
    setFind('')
    setSpeaker(null)
    setSelected(target)
    setFlash({ line: target.line, at: Date.now() })
  }

  async function addVocabWord(row: (typeof vocab)[number]) {
    const tokens = analyzed[row.line]
    const line = lines[row.line]
    if (!tokens || !line || row.inDeck) return
    const draft = vocabCardDraft({
      row,
      tokens,
      sentence: line.text,
      speaker: line.type === 'speech' ? line.speaker : '',
      scriptTitle: currentScriptTitle(),
      scriptId: sample?.id ?? savedScript?.id,
      deckId: activeDeckId,
    })
    if (!draft) return
    await library.addCard(draft)
  }

  function stopContinuous() {
    readSession.current += 1
    readQueue.current = []
    readOffset.current = -1
    readPin.current = null
    setReadingLine(null)
    setReadPhase('idle')
    try {
      haltSpeech(browserSpeech())
    } catch {
      /* no voice in this browser */
    }
  }

  function pauseContinuous() {
    readSession.current += 1
    setReadPhase('paused')
    try {
      haltSpeech(browserSpeech())
    } catch {
      /* no voice in this browser */
    }
  }

  function playContinuous(offset: number, session: number) {
    if (readSession.current !== session) return
    const index = readQueue.current[offset]
    if (index == null) {
      setReadingLine(null)
      return
    }
    readOffset.current = offset
    setReadingLine(index)
    const node = document.querySelector<HTMLElement>(`[data-line="${index}"]`)
    node?.scrollIntoView({ behavior: scrollBehavior(prefersReducedMotion()), block: 'nearest' })
    let spoke = false
    const line = linesRef.current[index]
    const speaker = line?.type === 'speech' ? line.speaker : ''
    try {
      spoke = speakText(browserSpeech(assignedVoice(castRef.current, scriptKeyRef.current ?? '', speaker)), line?.text ?? '', {
        onend: () => {
          if (readSession.current !== session || readOffset.current !== offset) return
          const following = advanceRead(readQueue.current, index)
          if (following == null) {
            setReadingLine(null)
            setReadPhase('idle')
            return
          }
          playContinuous(offset + 1, session)
        },
      })
    } catch {
      spoke = false
    }
    if (!spoke) {
      readSession.current += 1
      setReadingLine(null)
      setReadPhase('idle')
    }
  }

  function playFrom(start: number) {
    const session = readSession.current + 1
    readSession.current = session
    readPin.current = null
    readQueue.current = readOrder(audible, start)
    setReadPhase('playing')
    playContinuous(0, session)
  }

  function startContinuous() {
    const start = readStart(audible, selected?.line ?? null, bookmarked)
    if (start == null) return
    playFrom(start)
  }

  function continueContinuous() {
    const start = resumeLine(readingLine, readPin.current, audible)
    if (start == null) return
    playFrom(start)
  }

  function voiceOf(line: { type: string; speaker?: string } | undefined): string {
    const name = line?.type === 'speech' ? (line.speaker ?? '') : ''
    return assignedVoice(cast, scriptKey ?? '', name)
  }

  function chooseCastVoice(name: string, uri: string) {
    if (!scriptKey) return
    const next = saveCharacterVoices(browserPrefStore(), assignCharacterVoice(cast, scriptKey, name, uri))
    setCast(next)
    try {
      speakText(browserSpeech(uri), 'しおり')
    } catch {
      /* this browser has no voice */
    }
  }

  useEffect(() => {
    const refresh = () => setJaVoices(listJapaneseVoices())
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
    readSession.current += 1
    setReadingLine(null)
    setReadPhase('idle')
    setTocOpen(false)
    setRevealAll(false)
    try {
      haltSpeech(browserSpeech())
    } catch {
      /* no voice in this browser */
    }
  }, [scriptKey, find, speaker, lineScope, showEditor])

  useEffect(
    () => () => {
      readSession.current += 1
      try {
        haltSpeech(browserSpeech())
      } catch {
        /* no voice in this browser */
      }
    },
    [],
  )

  useEffect(() => {
    if (!flash || !visibleSet.has(flash.line)) return
    const node = document.querySelector<HTMLElement>(`[data-line="${flash.line}"]`)
    if (!node) return
    const reduced = prefersReducedMotion()
    node.scrollIntoView({ behavior: scrollBehavior(reduced), block: 'center' })
    if (!showResumeFlash(reduced)) return
    node.classList.remove('is-resume')
    void node.offsetWidth
    node.classList.add('is-resume')
    const timer = window.setTimeout(() => node.classList.remove('is-resume'), 1600)
    return () => window.clearTimeout(timer)
  }, [flash, visibleSet])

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
    if (holdScroll.current) {
      holdScroll.current = false
      return
    }
    if (!selected) return
    let cancel = false
    const place = () => {
      if (cancel) return
      const line = document.querySelector(`[data-line="${selected.line}"]`)
      const gloss = document.querySelector('.gloss')
      const header = document.querySelector('.topbar')
      const head = gloss?.querySelector('.headword') ?? gloss?.querySelector('.lemma') ?? gloss
      if (window.matchMedia('(max-width: 900px)').matches) {
        const narrow = document.querySelector(`[data-line="${selected.line}"]`)
        const drawer = document.querySelector('.gloss-wrap')
        if (!narrow) return
        const rect = narrow.getBoundingClientRect()
        const drawerTop = drawer ? drawer.getBoundingClientRect().top : window.innerHeight
        const limit = Math.min(drawerTop, window.innerHeight)
        if (rect.top < 8) return
        if (rect.bottom > limit - 12) window.scrollBy({ top: rect.bottom - limit + 16, behavior: 'auto' })
        return
      }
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

  useEffect(() => {
    if (!followTail.current || !tokenizer) return
    if (!liveIdRef.current || source !== liveIdRef.current) return
    const last = lines.length - 1
    if (last < 0) return
    const frame = window.requestAnimationFrame(() => {
      document.querySelector(`[data-line="${last}"]`)?.scrollIntoView({
        block: 'nearest',
        behavior: scrollBehavior(prefersReducedMotion()),
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [lines, source, tokenizer])

  const activeTokens = selected ? analyzed[selected.line] : undefined
  const activeToken = selected && activeTokens ? activeTokens[selected.token] : undefined
  const activeLine = selected ? lines[selected.line] : undefined

  const localExplanation =
    selected && activeTokens && activeToken ? explainLocally(activeTokens, selected.token, library.userDictionary) : ''

  useEffect(() => {
    if (aiLoaded.current) return
    aiLoaded.current = true
    const store = browserStore()
    setAiSaved(loadAiSettings(store))
    aiCache.current = loadExplainCache(store)
  }, [])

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
      setFind('')
      setSpeaker(null)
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
    const nextMarks = forgetLine(marks, id)
    setMarks(nextMarks)
    saveMarks(browserPrefStore(), nextMarks)
    void library.removeScript(id)
    if (liveIdRef.current === id) {
      liveIdRef.current = null
      liveScriptRef.current = null
      setLiveSessionId(null)
      feedRef.current = { ...EMPTY_LIVE_FEED }
      followTail.current = false
    }
    setSource('paste')
    setSelected(null)
    setEditing(false)
    setEditingCard(false)
    if (library.lastScriptId === id) library.setLastScriptId(null)
    setConfirmRemove(false)
  }

  function acceptPaste(text: string, id: string = crypto.randomUUID(), title?: string) {
    const naming = title !== undefined ? title : savedScript && id === savedScript.id ? pasteName : draftTitle
    const result = pasteScriptFrom(text, id, new Date(), naming)
    if (!result.ok) {
      setSource('paste')
      setEditing(false)
      setNotice(result.message)
      setPasteNote(null)
      return
    }
    void library.saveScript(result.script)
    saveScriptGlosses(browserPrefStore(), result.script.id, referenceGlosses(text))
    if (liveScriptRef.current?.id === result.script.id) {
      liveScriptRef.current = result.script
      const last = result.script.lines[result.script.lines.length - 1]
      feedRef.current = { lastSnapshot: null, lastKey: last ? liveLineKey(last) : null }
    }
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
    const base = liveScriptRef.current?.id === savedScript.id ? liveScriptRef.current : savedScript
    if (title === base.title) return
    const next = { ...base, title, titleZh: title }
    if (liveScriptRef.current?.id === next.id) liveScriptRef.current = next
    void library.saveScript(next)
  }

  function saveRenamedTitle() {
    if (!savedScript) return
    const base = liveScriptRef.current?.id === savedScript.id ? liveScriptRef.current : savedScript
    const title = nextScriptTitle(base.title, titleDraft)
    setRenaming(false)
    if (!title || title === base.title) return
    const next = { ...base, title, titleZh: title }
    if (liveScriptRef.current?.id === next.id) liveScriptRef.current = next
    setPasteName(title)
    void library.saveScript(next)
  }

  function exportManuscript() {
    if (!savedScript) return
    const title = scriptDisplayTitle(savedScript).replace(/[\\/:*?"<>|]/g, ' ').trim() || '台词'
    downloadUtf8(`${title}.txt`, exportScriptText(savedScript.lines))
  }

  function exportVocabSheet() {
    const title = currentScriptTitle().replace(/[\\/:*?"<>|]/g, ' ').trim() || '生词'
    downloadUtf8(`${title}-生词.tsv`, vocabTsv(vocabRows), 'text/tab-separated-values')
  }

  function exportStudyNote() {
    const title = currentScriptTitle()
    const translations = new Map<number, string>()
    for (const index of savedMarks) {
      const line = lines[index]
      if (!line) continue
      const live = translationOf(index, line.text)
      const text = live?.text && !live.error ? live.text : cachedTranslation(index, line.text)
      if (text) translations.set(index, text)
    }
    const markdown = studyNoteMarkdown({
      title,
      sentenceCount: lines.length,
      known: mastery.known,
      total: mastery.total,
      bookmarks: savedMarks.flatMap((index) => {
        const line = lines[index]
        if (!line) return []
        return [{ line: { speaker: line.type === 'speech' ? line.speaker : undefined, text: line.text }, translation: translations.get(index) }]
      }),
      words: vocab
        .filter((row) => !row.known)
        .map((row) => ({
          lemma: row.lemma,
          reading: row.reading,
          meaning: row.meaning,
          count: row.count,
          sentence: lines[row.line]?.text ?? '',
        })),
      cards: cardsForNote(library.cards, activeDeckId, { id: scriptKey, title }),
      glosses: lines.flatMap((line, index) => {
        const live = translationOf(index, line.text)
        const text = live?.text && !live.error ? live.text : ''
        if (!text) return []
        return [{ line: { speaker: line.type === 'speech' ? line.speaker : undefined, text: line.text }, translation: text }]
      }),
      journal: journalForExport(loadStudyNotes(browserPrefStore()), scriptKey),
    })
    downloadUtf8(studyNoteFilename(title), markdown, 'text/markdown')
  }

  function restartLive() {
    liveIdRef.current = null
    liveScriptRef.current = null
    setLiveSessionId(null)
    feedRef.current = { ...EMPTY_LIVE_FEED }
    followTail.current = false
  }

  function ingestLive(raw: string, manual: boolean): string | null {
    const result = ingestLiveText(feedRef.current, raw, sanitizeRef.current)
    feedRef.current = result.feed
    if (result.lines.length === 0) return manual ? manualLiveMessage(result.ignored) : null
    const id = liveIdRef.current ?? crypto.randomUUID()
    liveIdRef.current = id
    setLiveSessionId(id)
    const current = liveScriptRef.current?.id === id ? liveScriptRef.current : null
    const next = appendLiveScript(current, result.lines, id, new Date())
    if (!next) return null
    liveScriptRef.current = next
    followTail.current = true
    void library.saveScript(next)
    if (sourceRef.current !== id) setSelected(null)
    setEditing(false)
    setNotice(null)
    setPasteNote(null)
    setSource(id)
    library.setLastScriptId(id)
    return null
  }

  useEffect(() => {
    ingestRef.current = ingestLive
  })

  async function importGameFile(file: File) {
    let text = ''
    try {
      text = decodeGameLog(new Uint8Array(await file.arrayBuffer()))
    } catch {
      setNotice('这份文件没有读出来。')
      setPasteNote(null)
      return
    }
    const failure = fileImportFailure(file.name, text)
    if (failure) {
      setNotice(failure)
      setPasteNote(null)
      return
    }
    acceptPaste(text, crypto.randomUUID(), titleFromFilename(file.name))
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

  async function savePhrase() {
    if (!phrase) return
    const line = lines[phrase.line]
    const tokens = analyzed[phrase.line] ?? []
    if (!line) return
    const scriptTitle = currentScriptTitle()
    const speaker = line.type === 'speech' ? line.speaker : ''
    const draft = withFirstExample(
      withNewWordFields(
        {
          deckId: activeDeckId,
          kind: 'word',
          lemma: phrase.text,
          reading: phraseReading.trim() || phrase.reading,
          surface: phrase.text,
          meaning: phraseMeaning.trim(),
          sentence: line.text,
          sentenceReading: tokens.length > 0 ? sentenceReading(tokens) : '',
          speaker,
          scriptTitle,
          scriptId: sample?.id ?? savedScript?.id,
          lineIndex: phrase.line,
          explanation: phraseAi ?? '',
        },
        { reading: phraseReading, meaning: phraseMeaning, note: phraseNote },
      ),
    )
    const result = await library.addCard(draft)
    setBatchNote(result === 'added' ? '已收入' : '这张已经在了')
    if (result === 'added') setPhrase(null)
  }

  function explainPhrase() {
    if (!phrase) return
    const line = lines[phrase.line]
    if (!line) return
    const saved = loadAiSettings(browserStore())
    const settings = resolveAiSettings(saved, {
      apiKey: import.meta.env.VITE_LLM_API_KEY,
      baseUrl: import.meta.env.VITE_LLM_BASE_URL,
      model: import.meta.env.VITE_LLM_MODEL,
    })
    if (!settings) {
      setPhraseAi(null)
      setPhraseAiNote('先在「AI 接口」里配好模型。')
      return
    }
    setPhraseAiNote('正在讲解…')
    const context = dialogueContext(
      lines.map((item) => ({ speaker: item.type === 'speech' ? item.speaker : '', text: item.text })),
      phrase.line,
    )
    const messages = buildExplainMessages({
      surface: phrase.text,
      lemma: phrase.text,
      reading: phraseReading || phrase.reading,
      pos: '短语',
      before: context.before,
      current: context.current,
      after: context.after,
    })
    void completeChat(settings, messages).then((result) => {
      if (!result.ok || !result.content) {
        setPhraseAi(null)
        setPhraseAiNote(result.ok ? '没有读到讲解。' : result.message)
        return
      }
      const parsed = parseAiExplanation(result.content)
      const text =
        parsed.kind === 'sections'
          ? [parsed.sections.gloss, parsed.sections.sense, parsed.sections.grammar].filter(Boolean).join('\n')
          : parsed.text
      setPhraseAi(text || null)
      setPhraseAiNote(text ? null : '没有读到讲解。')
      if (text && !phraseMeaning.trim()) setPhraseMeaning(parsed.kind === 'sections' ? parsed.sections.gloss : text)
    })
  }

  const entry = activeToken
    ? lookupToken(activeToken)
    : undefined
  const preferred = activeToken ? preferredGloss(activeToken, entry, library.userDictionary) : undefined
  const userEntry = preferred?.entry
  const shownReading = preferred?.reading || ''
  const morph =
    activeToken && activeTokens && selected
      ? morphologyFor(activeTokens, selected.token, entry?.lemma === activeToken.lemma ? (entry?.reading ?? '') : '')
      : { lemma: null, lemmaReading: null, conjugation: null, usage: null }
  const selectionKey = selected && activeLine ? `${selected.line}:${selected.token}:${activeLine.text}` : ''
  const occurrences =
    activeToken && selected
      ? otherOccurrences(
          lines.map((line) => ({ text: line.text, speaker: line.type === 'speech' ? line.speaker : '' })),
          analyzed,
          activeToken.lemma,
          selected.line,
        )
      : []
  const hitsOpen = hitList.key === selectionKey && hitList.open
  const shownHits = visibleOccurrences(occurrences, hitsOpen)
  const foreignHits = activeToken
    ? otherManuscripts(manuscriptCorpus, scriptKey ?? '', {
        lemma: activeToken.lemma,
        surface: activeToken.surface,
        reading: activeToken.reading,
      })
    : []
  const foreignOpen = foreignList.key === selectionKey && foreignList.open
  const shownForeign = visibleOccurrences(foreignHits, foreignOpen)
  const localMeaning = activeToken ? glossLine(activeToken, preferred?.meanings) : ''
  const shownLabel = aiReady ? 'AI 讲解' : '本地讲解'
  const cardMeaning = prefillMeaning(localMeaning, aiGloss, meaningRef.current)

  useEffect(() => {
    meaningRef.current = null
    setAiGloss(null)
  }, [selectionKey])

  useEffect(() => {
    if (!selected || !activeToken || !activeLine) {
      setAiReady(false)
      setAiSections(null)
      setAiPlain(null)
      setAiNote(null)
      return
    }
    const settings = resolveAiSettings(aiSaved, {
      apiKey: import.meta.env.VITE_LLM_API_KEY,
      baseUrl: import.meta.env.VITE_LLM_BASE_URL,
      model: import.meta.env.VITE_LLM_MODEL,
    })
    if (!settings) {
      setAiReady(false)
      setAiSections(null)
      setAiPlain(null)
      setAiNote(null)
      return
    }
    const scriptId = sample?.id ?? savedScript?.id ?? 'draft'
    const key = explanationCacheKey(scriptId, selected.line, activeToken.surface, settings.model)
    const cached = readExplainCache(aiCache.current, key)
    const apply = (parsed: ParsedExplanation) => {
      setAiPlain(parsed.kind === 'plain' ? parsed.text : null)
      setAiSections(parsed.kind === 'sections' ? parsed.sections : null)
      setAiReady(true)
      setAiNote(null)
      const gloss = parsed.kind === 'sections' ? parsed.sections.gloss : ''
      if (gloss && (meaningRef.current === null || meaningRef.current === localMeaning)) setAiGloss(gloss)
    }
    if (cached) {
      apply(cached.parsed)
      return
    }
    let cancel = false
    const controller = new AbortController()
    setAiReady(false)
    setAiSections(null)
    setAiPlain(null)
    setAiNote('正在生成语境讲解…')
    const context = dialogueContext(lines, selected.line)
    const messages = buildExplainMessages({
      surface: activeToken.surface,
      lemma: activeToken.lemma,
      reading: shownReading || activeToken.reading,
      pos: entry?.pos || posLabel(activeToken.pos, activeToken.posDetail),
      before: context.before,
      current: {
        speaker: activeLine.type === 'speech' ? activeLine.speaker : '',
        text: activeLine.text,
      },
      after: context.after,
    })
    void completeChat(settings, messages, { signal: controller.signal }).then((result) => {
      if (cancel) return
      if (!result.ok || !result.content) {
        setAiReady(false)
        setAiSections(null)
        setAiPlain(null)
        setAiNote(aiFailureNote(result.ok ? '没有读到讲解。' : result.message))
        return
      }
      const parsed = parseAiExplanation(result.content)
      writeExplainCache(aiCache.current, key, parsed, new Date().toISOString())
      saveExplainCache(browserStore(), aiCache.current)
      apply(parsed)
    })
    return () => {
      cancel = true
      controller.abort()
    }
  }, [selected, activeToken, activeLine, aiSaved, retell, lines, sample?.id, savedScript?.id, localMeaning, entry, shownReading])
  const saved = useMemo(() => savedLemmas(library.cards, activeDeckId), [library.cards, activeDeckId])
  const vocab = useMemo(
    () =>
      indexVocabulary(
        analyzed.map((tokens) => ({ tokens })),
        {
          deckId: activeDeckId,
          cards: library.cards,
          known,
          userDictionary: library.userDictionary,
        },
      ),
    [analyzed, activeDeckId, library.cards, known, library.userDictionary],
  )
  const mastery = useMemo(() => masteryCounts(vocab), [vocab])
  const vocabRows = listedVocab(vocab, vocabScope, vocabOpen ? find : '')
  const vocabNote = vocabEmptyLabel(vocab, vocabRows, vocabScope, vocabOpen ? find : '')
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
        known,
      ),
    [lines, analyzed, library.cards, activeDeckId, sample?.title, sample?.id, savedScript, draftTitle, known],
  )
  const manualKnown = Boolean(activeToken && library.knownWords.includes(knownLemma(activeToken.lemma)))
  const knownNote = activeToken
    ? knownStatusLine({
        manual: manualKnown,
        inDeck: Boolean(deckWord(library.cards, activeDeckId, activeToken.lemma)),
        mastered: isMasteredLemma(activeToken.lemma, library.cards),
      })
    : null
  const savedCard = activeToken ? deckWord(library.cards, activeDeckId, activeToken.lemma) : undefined
  const wordSaved = Boolean(savedCard)
  const savedDue = savedCard ? dueHint(savedCard.fsrs.due, new Date()) : null
  const lineExamples = savedCard ? listedExamples(savedCard) : []
  const sentenceLabel = exampleLabel(lineExamples, activeLine?.text ?? '')
  const lineStored = sentenceLabel === '已收入此句'
  const dictFormOpen = Boolean(activeToken && (!wordSaved || editingCard))

  function rememberWord(reading: string, meaning: string) {
    if (!activeToken) return
    library.saveUserEntry({ term: userEntry?.term || entryTerm(activeToken), reading, meaning })
  }

  function forgetWord() {
    if (!userEntry) return
    library.removeUserEntry(userEntry.term)
  }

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
    if (!focus) {
      delete document.documentElement.dataset.focus
      return
    }
    document.documentElement.dataset.focus = 'on'
    return () => {
      delete document.documentElement.dataset.focus
    }
  }, [focus])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const action = readerKeyAction(event.key, wordSaved, event.shiftKey)
      if (action === 'none') return
      event.preventDefault()
      if (action === 'line-prev' || action === 'line-next') {
        const line = stepLine(visibleIndexes, selected?.line ?? null, action === 'line-next' ? 1 : -1)
        if (line == null) return
        const token = firstClickableToken(analyzed[line] ?? [])
        holdScroll.current = true
        if (token != null) setSelected({ line, token })
        setFlash({ line, at: Date.now() })
        return
      }
      if (action === 'speak-word' || action === 'speak-line') {
        if (!activeToken || !activeLine) return
        const text = action === 'speak-line' ? activeLine.text : readingSpeech(shownReading, activeToken.lemma)
        const speaker = activeLine.type === 'speech' ? activeLine.speaker : ''
        try {
          speakText(browserSpeech(assignedVoice(cast, scriptKey ?? '', speaker)), text)
        } catch {
          /* no voice in this browser */
        }
        return
      }
      if (action === 'bookmark') {
        if (selected == null) return
        toggleBookmark(selected.line)
        return
      }
      if (action === 'translate') {
        if (selected == null) return
        toggleLineTranslation(selected.line)
        return
      }
      if (action === 'known') {
        if (activeToken) library.setKnown(activeToken.lemma, !manualKnown)
        return
      }
      if (action === 'focus') {
        setFocus((on) => {
          if (!on) {
            setVocabOpen(false)
            setTocOpen(false)
            setHookOpen(false)
            setShotOpen(false)
          }
          return !on
        })
        return
      }
      if (action === 'clear') {
        if (editingCard) setEditingCard(false)
        else if (focusEscape(selected != null, focus) === 'clear') setSelected(null)
        else setFocus(false)
        return
      }
      if (action === 'add') {
        void save('word', pendingFields ?? undefined)
        return
      }
      const spots = contentSpots(analyzed.map((tokens) => ({ tokens }))).filter((spot) => visibleSet.has(spot.line))
      const next = moveSelection(spots, selected, action === 'next' ? 1 : -1)
      if (next) setSelected(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function lineViewKey(index: number, text: string) {
    return `${scriptKey ?? 'draft'}:${index}:${text}`
  }

  useEffect(() => {
    if (!scriptKey) return
    const saved = loadScriptGlosses(browserPrefStore(), scriptKey)
    if (saved.length === 0) return
    setLineTranslations((prev) => {
      let changed = false
      const next = { ...prev }
      for (const item of saved) {
        const line = lines[item.index]
        const index = line?.text === item.text ? item.index : lines.findIndex((entry) => entry.text === item.text)
        if (index < 0) continue
        const key = `${scriptKey}:${index}:${lines[index]?.text ?? item.text}`
        if (next[key]?.text) continue
        next[key] = { text: item.translation, hidden: true, error: null, pending: false, unconfigured: false }
        changed = true
      }
      return changed ? next : prev
    })
  }, [scriptKey, lines])

  useEffect(() => {
    if (!scriptKey) return
    const line = readingLine ?? selected?.line
    if (line == null || line < 0) return
    setLastSentences((prev) => {
      if (prev[scriptKey] === line) return prev
      return saveLastSentences(browserPrefStore(), rememberSentence(prev, scriptKey, line))
    })
  }, [scriptKey, readingLine, selected?.line])

  function translationOf(index: number, text: string) {
    return lineTranslations[lineViewKey(index, text)]
  }

  function cachedTranslation(index: number, text: string): string | null {
    const settings = resolveAiSettings(aiSaved, {
      apiKey: import.meta.env.VITE_LLM_API_KEY,
      baseUrl: import.meta.env.VITE_LLM_BASE_URL,
      model: import.meta.env.VITE_LLM_MODEL,
    })
    if (!settings) return null
    const cached = readExplainCache(aiCache.current, translationCacheKey(scriptKey ?? 'draft', index, text, settings.model))
    if (cached?.parsed.kind === 'plain' && cached.parsed.text) return cached.parsed.text
    const shown = translationOf(index, text)
    return shown?.text || null
  }

  async function translateLine(index: number, force = false) {
    const line = lines[index]
    if (!line) return
    const key = lineViewKey(index, line.text)
    const settings = resolveAiSettings(aiSaved, {
      apiKey: import.meta.env.VITE_LLM_API_KEY,
      baseUrl: import.meta.env.VITE_LLM_BASE_URL,
      model: import.meta.env.VITE_LLM_MODEL,
    })
    const context = dialogueContext(
      lines.map((item) => ({ speaker: item.type === 'speech' ? item.speaker : '', text: item.text })),
      index,
    )
    if (!settings) {
      setLineTranslations((prev) => ({
        ...prev,
        [key]: { text: '', hidden: false, error: TRANSLATE_UNCONFIGURED, pending: false, unconfigured: true },
      }))
      return
    }
    setLineTranslations((prev) => ({
      ...prev,
      [key]: { text: prev[key]?.text ?? '', hidden: false, error: null, pending: true, unconfigured: false },
    }))
    const result = await translateSentence({
      settings,
      scriptId: scriptKey ?? 'draft',
      lineIndex: index,
      text: line.text,
      ...context,
      cache: aiCache.current,
      force,
    })
    if (result.ok) saveExplainCache(browserStore(), aiCache.current)
    setLineTranslations((prev) => ({
      ...prev,
      [key]: result.ok
        ? { text: result.text, hidden: false, error: null, pending: false, unconfigured: false }
        : {
            text: '',
            hidden: false,
            error: result.message,
            pending: false,
            unconfigured: Boolean(result.unconfigured),
          },
    }))
  }

  function toggleLineTranslation(index: number) {
    const line = lines[index]
    if (!line) return
    const key = lineViewKey(index, line.text)
    const current = lineTranslations[key]
    if (current?.text && !current.error) {
      const showing = showReference(current, revealAll)
      setLineTranslations((prev) => ({ ...prev, [key]: { ...current, hidden: showing, userHid: showing } }))
      return
    }
    void translateLine(index)
  }

  async function collectLine(edits?: CardEdits) {
    const example = currentExample()
    if (!example || !activeLine || !activeTokens || !selected) return
    if (savedCard) library.addExample(savedCard.id, example)
    else await save('word', edits)
    const translation = cachedTranslation(selected.line, activeLine.text)
    if (!translation) return
    const sentence = draftSentenceCard({
      tokens: activeTokens,
      sentence: activeLine.text,
      speaker: activeLine.type === 'speech' ? activeLine.speaker : '',
      scriptTitle: currentScriptTitle(),
      scriptId: sample?.id ?? savedScript?.id,
      lineIndex: selected.line,
      deckId: activeDeckId,
    })
    const edited = edits && edits.meaning.trim() !== localMeaning.trim() ? edits.meaning : null
    await library.addCard({ ...sentence, meaning: sentenceCardMeaning(sentence.meaning, translation, edited) })
  }

  function retellWord() {
    if (!selected || !activeToken) return
    const settings = resolveAiSettings(aiSaved, {
      apiKey: import.meta.env.VITE_LLM_API_KEY,
      baseUrl: import.meta.env.VITE_LLM_BASE_URL,
      model: import.meta.env.VITE_LLM_MODEL,
    })
    if (!settings) return
    const scriptId = sample?.id ?? savedScript?.id ?? 'draft'
    dropExplainCache(aiCache.current, explanationCacheKey(scriptId, selected.line, activeToken.surface, settings.model))
    saveExplainCache(browserStore(), aiCache.current)
    setRetell((value) => value + 1)
  }

  const aiActive = Boolean(
    resolveAiSettings(aiSaved, {
      apiKey: import.meta.env.VITE_LLM_API_KEY,
      baseUrl: import.meta.env.VITE_LLM_BASE_URL,
      model: import.meta.env.VITE_LLM_MODEL,
    }),
  )
  const aiPanel = aiOpen ? (
    <AiSettingsPanel
      initial={aiSaved ?? { baseUrl: '', model: '', apiKey: '' }}
      onSave={(settings) => {
        saveAiSettings(browserStore(), settings)
        setAiSaved(settings)
      }}
      onClear={() => {
        saveAiSettings(browserStore(), null)
        setAiSaved(null)
      }}
    />
  ) : null

  return (
    <div className={['reader', selected || phrase ? 'is-looking' : '', focus ? 'is-focus' : ''].filter(Boolean).join(' ')}>
      <div className="manuscript" data-size={readerSize}>
        <p className="toc-label">原稿</p>
        <div className="toc-tabs">
          {manuscriptTabs.map((item) => {
            const pinned = pins.includes(item.id)
            if (item.kind === 'sample') {
              return (
                <button
                  key={item.id}
                  type="button"
                  className={[source === item.id ? 'toc-btn is-active' : 'toc-btn', pinned ? 'is-pinned' : ''].filter(Boolean).join(' ')}
                  title={truncatedTitle(item.sample.titleZh)}
                  onClick={() => chooseSource(item.id)}
                >
                  {sourceTabLabel(item.sample.titleZh)}
                </button>
              )
            }
            const full = pasteTabLabel(item.script)
            return (
              <button
                key={item.id}
                type="button"
                className={[source === item.id ? 'toc-btn is-active' : 'toc-btn', pinned ? 'is-pinned' : ''].filter(Boolean).join(' ')}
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
            <span>字号</span>
            {READER_SIZES.map((size, index) => (
              <span key={size}>
                {index > 0 && <span className="scope-dot">·</span>}
                <button
                  type="button"
                  className={readerSize === size ? 'scope-btn is-active' : 'scope-btn'}
                  onClick={() => {
                    setReaderSize(size)
                    saveReaderSize(browserPrefStore(), size)
                  }}
                >
                  {READER_SIZE_LABEL[size]}
                </button>
              </span>
            ))}
          </p>
          <p className="ruby-switch">
            {WRITING_MODES.map((mode, index) => (
              <span key={mode}>
                {index > 0 && <span className="scope-dot">·</span>}
                <button
                  type="button"
                  className={writing === mode ? 'scope-btn is-active' : 'scope-btn'}
                  onClick={() => {
                    setWriting(mode)
                    saveWritingMode(browserPrefStore(), mode)
                  }}
                >
                  {WRITING_MODE_LABEL[mode]}
                </button>
              </span>
            ))}
          </p>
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
          <p className="ruby-switch">
            <button
              type="button"
              className={markUnknown ? 'scope-btn is-active' : 'scope-btn'}
              onClick={() => {
                const next = !markUnknown
                setMarkUnknown(next)
                saveMarkUnknown(browserPrefStore(), next)
              }}
            >
              标生词
            </button>
          </p>
        </div>
        <div className="toc-tools">
          <button type="button" className="text-btn" onClick={() => void readClipboard()}>
            从剪贴板读入
          </button>
          <button type="button" className="text-btn" onClick={() => gameFileRef.current?.click()}>
            读入文件
          </button>
          <input
            ref={gameFileRef}
            className="file-input"
            type="file"
            accept=".txt,.log,.srt,.vtt,.ass,.ssa,text/plain,text/vtt"
            aria-label="读入游戏台词文件"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void importGameFile(file)
            }}
          />
          <button
            type="button"
            className={hookOpen ? 'text-btn is-active' : 'text-btn'}
            aria-pressed={hookOpen}
            onClick={() => setHookOpen((value) => !value)}
          >
            接台词
          </button>
          <button
            type="button"
            className={shotOpen ? 'text-btn is-active' : 'text-btn'}
            aria-pressed={shotOpen}
            onClick={() => setShotOpen((value) => !value)}
          >
            截图读入
          </button>
          {pasteNote && <span className="batch-note">{pasteNote}</span>}
        </div>
      </div>
      <GameHookPanel
        open={hookOpen}
        canRestart={liveSessionId !== null}
        onText={onLiveText}
        onSanitize={onSanitize}
        onRestart={restartLive}
        onOpen={onOpenHook}
      />
      <ScreenshotImport
        open={shotOpen}
        canAppend={Boolean(savedScript)}
        saved={aiSaved}
        env={{
          apiKey: import.meta.env.VITE_LLM_API_KEY,
          baseUrl: import.meta.env.VITE_LLM_BASE_URL,
          model: import.meta.env.VITE_LLM_MODEL,
        }}
        onOpenAi={() => setAiOpen(true)}
        onCommit={(text, mode) => {
          if (mode === 'append' && savedScript) {
            const parsed = parseScript(text)
            if (parsed.length === 0) {
              setNotice('画面里没有读到日文台词。')
              return
            }
            const base = liveScriptRef.current?.id === savedScript.id ? liveScriptRef.current : savedScript
            const next = appendLiveScript(base, parsed, base.id, new Date(), base.title)
            if (!next) return
            if (liveScriptRef.current?.id === next.id) {
              liveScriptRef.current = next
              const last = next.lines[next.lines.length - 1]
              feedRef.current = { lastSnapshot: null, lastKey: last ? liveLineKey(last) : null }
            }
            void library.saveScript(next)
            setEditing(false)
            setSelected(null)
            setNotice(null)
            setPasteNote('已读入')
            setSource(next.id)
            library.setLastScriptId(next.id)
            return
          }
          acceptPaste(text, crypto.randomUUID(), '截图台词')
        }}
      />
      <p className="reader-hint">
        <span>{READER_HINT}</span>
        <button type="button" className="hint-help" onClick={() => onHelp?.()}>
          ? 快捷键
        </button>
      </p>

      <article className="script">
        <header>
          <div className="script-heading">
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
          {focus && (
            <p className="focus-exit">
              <button type="button" className="text-btn" onClick={() => setFocus(false)}>
                退出专注
              </button>
              <span className="scope-dot">·</span>
              <span>F</span>
            </p>
          )}
          </div>
          {focus && progressText && <p className="focus-at">{progressText}</p>}
          <p className="script-blurb">{sample ? sample.blurb : (savedScript?.blurb ?? '留在这台浏览器里，不会上传。')}</p>
          {!showEditor && lines.length > 0 && (
            <p className="resume-row">
              {scriptKey && (
                <button
                  type="button"
                  className={pins.includes(scriptKey) ? 'text-btn is-active' : 'text-btn'}
                  onClick={() => setPins(savePins(browserPrefStore(), togglePin(pins, scriptKey)))}
                >
                  {pinLabel(pins.includes(scriptKey))}
                </button>
              )}
              {progressText && <span className="read-at">{progressText}</span>}
              {scriptKey && showLastSentence(lastSentences[scriptKey], lines.length) && (
                <button type="button" className="text-btn" onClick={() => resume(lastSentences[scriptKey] ?? 0)}>
                  回到上次
                </button>
              )}
              {bookmarked != null && (
                <>
                  <button type="button" className="text-btn" onClick={() => resume(bookmarked)}>
                    {resumeLabel(bookmarked)}
                  </button>
                  <button type="button" className="text-btn" onClick={clearBookmark}>
                    清除书签
                  </button>
                </>
              )}
              {audible.length > 0 && (
                <>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => (readPhase === 'playing' ? pauseContinuous() : readPhase === 'paused' ? continueContinuous() : startContinuous())}
                  >
                    {readControls(readPhase).primary}
                  </button>
                  {readControls(readPhase).stop && (
                    <button type="button" className="text-btn" onClick={stopContinuous}>
                      停读
                    </button>
                  )}
                  {readingLine != null && <span className="read-progress">{readProgress(audible, readingLine)}</span>}
                </>
              )}
              {(readingLine != null || activeLine) && (
                <SlowReplay
                  text={(readingLine != null ? lines[readingLine] : activeLine)?.text ?? ''}
                  voiceURI={voiceOf(readingLine != null ? lines[readingLine] : activeLine)}
                />
              )}
              {speakers.length > 0 && (
                <button
                  type="button"
                  className={castOpen ? 'text-btn is-active' : 'text-btn'}
                  onClick={() => setCastOpen((open) => !open)}
                >
                  {VOICE_CAST_LABEL}
                </button>
              )}
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  if (!vocabOpen) stopContinuous()
                  setVocabOpen((open) => !open)
                }}
              >
                {vocabViewLabel(vocabOpen, unknownCount(vocab))}
              </button>
              {chapters.length >= 2 && (
                <button type="button" className={tocOpen ? 'text-btn is-active' : 'text-btn'} onClick={() => setTocOpen((open) => !open)}>
                  {chapterTocLabel(chapters.length)}
                </button>
              )}
              {tokenizer && <span className="mastery-count">{masteryLabel(mastery.known, mastery.total)}</span>}
              {lines.some((line, index) => {
                const view = lineTranslations[`${scriptKey ?? 'draft'}:${index}:${line.text}`]
                return Boolean(view?.text && !view.error)
              }) && (
                <button type="button" className={revealAll ? 'text-btn is-active' : 'text-btn'} onClick={() => setRevealAll((value) => !value)}>
                  {glossToggleLabel(revealAll)}
                </button>
              )}
              <button type="button" className="text-btn" onClick={exportStudyNote}>
                导出笔记
              </button>
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  setVocabOpen(false)
                  setTocOpen(false)
                  setHookOpen(false)
                  setShotOpen(false)
                  setFocus(true)
                }}
              >
                专注
              </button>
            </p>
          )}
          {castOpen && speakers.length > 0 && !showEditor && (
            <div className="voice-cast" role="region" aria-label="角色音色">
              {speakers.map((name) => {
                const chosen = assignedVoice(cast, scriptKey ?? '', name)
                return (
                  <p key={name} className="voice-cast-row">
                    <span className="voice-cast-name jp" lang="ja">
                      {name}
                    </span>
                    <select
                      className="quiet-select"
                      aria-label={`${name}的音色`}
                      value={jaVoices.some((voice) => voice.voiceURI === chosen) ? chosen : ''}
                      onChange={(event) => chooseCastVoice(name, event.target.value)}
                    >
                      <option value="">{DEFAULT_VOICE_LABEL}</option>
                      {jaVoices.map((voice) => (
                        <option key={voice.voiceURI} value={voice.voiceURI}>
                          {voice.name}
                        </option>
                      ))}
                    </select>
                  </p>
                )
              })}
              {jaVoices.length === 0 && <p className="voice-cast-note">{NO_JA_VOICES}</p>}
            </div>
          )}
          {tocOpen && chapters.length >= 2 && (
            <ol className="chapter-toc">
              {chapters.map((chapter) => (
                <li key={chapter.line}>
                  <button
                    type="button"
                    onClick={() => {
                      setTocOpen(false)
                      setVocabOpen(false)
                      resume(chapter.line)
                    }}
                  >
                    <span className="jp" lang="ja">
                      {chapter.title}
                    </span>
                    <span className="chapter-at">第 {chapter.line + 1} 句</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </header>

        {showEditor && (
          <div className="paste">
            <textarea
              className="paste-area jp"
              lang="ja"
              value={draft}
              placeholder={'人名用冒号、【】或「」。舞台说明用括号。\n春：まだ、雨が降っている。'}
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
            {renaming ? (
              <form
                className="title-rename"
                onSubmit={(event) => {
                  event.preventDefault()
                  saveRenamedTitle()
                }}
              >
                <input
                  className="quiet-input"
                  aria-label="篇名"
                  value={titleDraft}
                  autoFocus
                  onChange={(event) => setTitleDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      setRenaming(false)
                    }
                  }}
                />
                <button type="submit" className="text-btn">
                  保存
                </button>
                <button type="button" className="text-btn" onClick={() => setRenaming(false)}>
                  取消
                </button>
              </form>
            ) : (
              <>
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
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    setTitleDraft(scriptDisplayTitle(savedScript))
                    setRenaming(true)
                    setConfirmRemove(false)
                  }}
                >
                  改标题
                </button>
                <button type="button" className="text-btn" onClick={exportManuscript}>
                  导出台词
                </button>
                {!confirmRemove && (
                  <button type="button" className="text-btn" onClick={() => setConfirmRemove(true)}>
                    移出
                  </button>
                )}
              </>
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

        {!showEditor && lines.length > 0 && (
          <div className="script-find">
            <label className="find-field">
              查找台词
              <input
                className="quiet-input"
                aria-label="查找台词"
                value={find}
                onChange={(event) => {
                  setFind(event.target.value)
                  setSearchMore(false)
                }}
              />
            </label>
            <p className="ruby-switch find-reach">
              {SEARCH_REACHES.map((reach, index) => (
                <span key={reach}>
                  {index > 0 && <span className="scope-dot">·</span>}
                  <button
                    type="button"
                    className={findReach === reach ? 'scope-btn is-active' : 'scope-btn'}
                    onClick={() => {
                      setFindReach(reach)
                      setSearchMore(false)
                    }}
                  >
                    {SEARCH_REACH_LABEL[reach]}
                  </button>
                </span>
              ))}
            </p>
            {!vocabOpen && (
              <p className="ruby-switch line-scope">
                {LINE_SCOPES.map((scope, index) => (
                  <span key={scope}>
                    {index > 0 && <span className="scope-dot">·</span>}
                    <button
                      type="button"
                      className={lineScope === scope ? 'scope-btn is-active' : 'scope-btn'}
                      onClick={() => setLineScope(scope)}
                    >
                      {scope === 'mark' ? bookmarkScopeLabel(savedMarks.length) : LINE_SCOPE_LABEL[scope]}
                    </button>
                  </span>
                ))}
              </p>
            )}
            {speakers.length >= 2 && !vocabOpen && (
              <p className="ruby-switch find-speakers">
                <button
                  type="button"
                  className={speaker ? 'scope-btn' : 'scope-btn is-active'}
                  onClick={() => setSpeaker(null)}
                >
                  全部
                </button>
                {speakers.map((name) => (
                  <span key={name}>
                    <span className="scope-dot">·</span>
                    <button
                      type="button"
                      className={speaker === name ? 'scope-btn is-active' : 'scope-btn'}
                      onClick={() => setSpeaker(name)}
                    >
                      {name}
                    </button>
                  </span>
                ))}
              </p>
            )}
            {finding && !vocabOpen && (
              <p className="find-meta">
                <span>{filterCountLabel(visibleIndexes.length, lines.length)}</span>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    setFind('')
                    setSpeaker(null)
                    setLineScope('all')
                  }}
                >
                  清除
                </button>
              </p>
            )}
            {findReach === 'all' && shownGlobal.length > 0 && (
              <div className="global-hits">
                <ul className="elsewhere-list">
                  {shownGlobal.map((hit) => (
                    <li key={`${hit.scriptId}:${hit.line}`}>
                      <button
                        type="button"
                        className="elsewhere-hit"
                        onClick={() => openManuscriptHit(hit.scriptId, hit.line, '')}
                      >
                        <span className="elsewhere-title">
                          <span className="jp" lang="ja">
                            {hit.title}
                          </span>
                          {hit.speaker && (
                            <span className="elsewhere-speaker" lang="ja">
                              {hit.speaker}
                            </span>
                          )}
                        </span>
                        <span className="jp global-hit-text" lang="ja">
                          {hit.start < 0 ? (
                            hit.text
                          ) : (
                            <>
                              {[...hit.text].slice(0, hit.start).join('')}
                              <mark className="find-mark">{[...hit.text].slice(hit.start, hit.end).join('')}</mark>
                              {[...hit.text].slice(hit.end).join('')}
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {globalHits.length > shownGlobal.length && (
                  <button type="button" className="text-btn elsewhere-more" onClick={() => setSearchMore(true)}>
                    {searchMoreLabel(globalHits.length - shownGlobal.length)}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {findMiss && !vocabOpen && <p className="note-line">{findMiss}</p>}

        {!tokenizer && !error && <p className="loading">正在摊开词典</p>}
        {error && <p className="note-line">{error}</p>}

        {tokenizer && !showEditor && vocabOpen && (
          <div className="vocab-index">
            <p className="ruby-switch vocab-scope">
              <button
                type="button"
                className={vocabScope === 'new' ? 'scope-btn is-active' : 'scope-btn'}
                onClick={() => setVocabScope('new')}
              >
                只看生词
              </button>
              <span className="scope-dot">·</span>
              <button
                type="button"
                className={vocabScope === 'all' ? 'scope-btn is-active' : 'scope-btn'}
                onClick={() => setVocabScope('all')}
              >
                含已熟
              </button>
              <button type="button" className="text-btn vocab-export" onClick={exportVocabSheet}>
                导出词表
              </button>
            </p>
            {vocabNote && <p className="note-line">{vocabNote}</p>}
            {vocabRows.length > 0 && (
              <ul className="vocab-list">
                {vocabRows.map((row) => (
                  <li key={row.lemma} className="vocab-row">
                    <span className="vocab-main">
                      <span className="vocab-lemma jp" lang="ja">
                        {row.lemma}
                      </span>
                      {row.reading && row.reading !== row.lemma && (
                        <span className="vocab-reading kana" lang="ja">
                          {row.reading}
                        </span>
                      )}
                      {row.meaning && <span className="vocab-meaning">{row.meaning}</span>}
                      <span className="vocab-count">×{row.count}</span>
                    </span>
                    <span className="vocab-actions">
                      <button type="button" className="text-btn" onClick={() => openVocabWord(row)}>
                        看原句
                      </button>
                      <button type="button" className="text-btn" onClick={() => library.setKnown(row.lemma, !row.known)}>
                        {knownButtonLabel(row.known)}
                      </button>
                      {row.inDeck ? (
                        <span className="vocab-decked">{vocabAddLabel(true)}</span>
                      ) : (
                        <button type="button" className="text-btn" onClick={() => void addVocabWord(row)}>
                          {vocabAddLabel(false)}
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tokenizer && !showEditor && !vocabOpen && (
          <div
            className={['script-lines', writingModeClass(writing), markUnknownClass(markUnknown)].filter(Boolean).join(' ')}
            data-writing={writingModeAttribute(writing)}
            data-size={readerSize}
            ref={linesBox}
            onMouseUp={capturePhrase}
          >
          {lines.map((line, index) => {
            if (!visibleSet.has(index)) return null
            const tokens = analyzed[index] ?? []
            const picked = selected?.line === index
            const lineClass = (base: string) => [base, picked ? 'is-picked' : '', readingLine === index ? 'is-reading' : ''].filter(Boolean).join(' ')
            const view = translationOf(index, line.text)
            const mark = (
              <span className="line-actions">
                {scriptKey && (
                  <button type="button" className="text-btn line-mark" onClick={() => toggleBookmark(index)}>
                    书签
                  </button>
                )}
                <button type="button" className="text-btn line-mark" onClick={() => toggleLineTranslation(index)}>
                  {translateButtonLabel(view?.text && !view.error ? (showReference(view, revealAll) ? 'shown' : 'hidden') : 'idle')}
                </button>
              </span>
            )
            const translation = showReference(view, revealAll) ? (
              view.pending && !view.text ? (
                <span className="line-translation">{TRANSLATE_PENDING}</span>
              ) : view.unconfigured ? (
                <span className="line-translation">
                  {TRANSLATE_UNCONFIGURED}
                  <button type="button" className="text-btn" onClick={() => setAiOpen(true)}>
                    {TRANSLATE_OPEN}
                  </button>
                </span>
              ) : view.error ? (
                <span className="line-translation">{view.error}</span>
              ) : (
                <>
                  <span className="line-translation" lang="zh-Hans">
                    {view.text}
                  </span>
                  <span className="line-translation-tools">
                    <button type="button" className="text-btn" onClick={() => void translateLine(index, true)}>
                      {TRANSLATE_RETRY}
                    </button>
                    <button type="button" className="text-btn" onClick={() => toggleLineTranslation(index)}>
                      {TRANSLATE_HIDE}
                    </button>
                  </span>
                </>
              )
            ) : null
            if (line.type === 'direction') {
              return (
                <p key={index} className={lineClass('direction jp')} lang="ja" data-line={index}>
                  <RubyLine
                    tokens={tokens}
                    saved={saved}
                    known={known}
                    furigana={library.furigana}
                    markWords={markUnknown}
                    selected={picked ? selected.token : null}
                    onSelect={(token) => selectToken(index, token)}
                  />
                  {mark}
                  {translation}
                </p>
              )
            }
            if (line.type === 'speech') {
              return (
                <div key={index} className={lineClass('utterance')} data-line={index}>
                  <div className="speaker-row">
                    <div className="speaker kana" lang="ja">
                      {line.speaker}
                    </div>
                    {mark}
                  </div>
                  <p className="speech jp" lang="ja">
                    <RubyLine
                      tokens={tokens}
                      saved={saved}
                      known={known}
                    furigana={library.furigana}
                    markWords={markUnknown}
                    selected={picked ? selected.token : null}
                      onSelect={(token) => selectToken(index, token)}
                    />
                  </p>
                  {translation}
                </div>
              )
            }
            return (
              <p key={index} className={lineClass('speech jp')} lang="ja" data-line={index}>
                <RubyLine
                  tokens={tokens}
                  saved={saved}
                  known={known}
                    furigana={library.furigana}
                    markWords={markUnknown}
                    selected={picked ? selected.token : null}
                  onSelect={(token) => selectToken(index, token)}
                />
                {mark}
                {translation}
              </p>
            )
          })}
          </div>
        )}
      </article>

      <aside className="gloss-wrap" aria-label="旁注">
        <div className="gloss">
          {phrase && lines[phrase.line] ? (
            <>
              <div className="kicker-row">
                <p className="kicker">所选短语</p>
                <button type="button" className="text-btn gloss-close" onClick={() => setPhrase(null)}>
                  收起
                </button>
              </div>
              <div className="headword">
                <h2 className="lemma jp" lang="ja">
                  {phrase.text}
                </h2>
                <SpeakButton
                  text={readingSpeech(phraseReading || phrase.reading, phrase.text)}
                  label="朗读"
                  voiceURI={voiceOf(lines[phrase.line])}
                />
                <SlowReplay
                  text={readingSpeech(phraseReading || phrase.reading, phrase.text)}
                  voiceURI={voiceOf(lines[phrase.line])}
                />
              </div>
              <label className="phrase-field">
                <span>读音</span>
                <input
                  className="quiet-input"
                  lang="ja"
                  value={phraseReading}
                  onChange={(event) => setPhraseReading(event.target.value)}
                />
              </label>
              <label className="phrase-field">
                <span>释义</span>
                <input className="quiet-input" value={phraseMeaning} onChange={(event) => setPhraseMeaning(event.target.value)} />
              </label>
              <label className="phrase-field">
                <span>笔记</span>
                <input className="quiet-input" value={phraseNote} onChange={(event) => setPhraseNote(event.target.value)} />
              </label>
              <p className="quote jp" lang="ja">
                <PhraseText text={lines[phrase.line]?.text ?? ''} />
              </p>
              <p className="gloss-speak">
                <SpeakButton
                  text={
                    analyzed[phrase.line] && analyzed[phrase.line].length > 0
                      ? sentenceReading(analyzed[phrase.line])
                      : (lines[phrase.line]?.text ?? '')
                  }
                  label="读这句"
                  voiceURI={voiceOf(lines[phrase.line])}
                />
                <SlowReplay
                  text={
                    analyzed[phrase.line] && analyzed[phrase.line].length > 0
                      ? sentenceReading(analyzed[phrase.line])
                      : (lines[phrase.line]?.text ?? '')
                  }
                  voiceURI={voiceOf(lines[phrase.line])}
                />
                <button type="button" className="text-btn" onClick={() => toggleLineTranslation(phrase.line)}>
                  {translateButtonLabel(
                    translationOf(phrase.line, lines[phrase.line]?.text ?? '')?.text &&
                      !translationOf(phrase.line, lines[phrase.line]?.text ?? '')?.error
                      ? translationOf(phrase.line, lines[phrase.line]?.text ?? '')?.hidden
                        ? 'hidden'
                        : 'shown'
                      : 'idle',
                  )}
                </button>
                <button type="button" className="text-btn" onClick={explainPhrase}>
                  AI 讲解
                </button>
              </p>
              {phraseAiNote && <p className="ai-note">{phraseAiNote}</p>}
              {phraseAi && <p className="meaning">{phraseAi}</p>}
              <button type="button" className="action is-ink phrase-save" onClick={() => void savePhrase()}>
                收为短语卡片
              </button>
            </>
          ) : activeToken && activeLine ? (
            <>
              <div className="kicker-row">
                <p className="kicker">{shownLabel}</p>
                <button
                  type="button"
                  className={aiOpen ? 'text-btn is-active' : 'text-btn'}
                  onClick={() => setAiOpen((value) => !value)}
                >
                  AI 接口
                </button>
                <button type="button" className="text-btn gloss-close" onClick={() => setSelected(null)}>
                  收起
                </button>
                {aiActive && (aiReady || aiNote?.startsWith('语境')) && (
                  <button type="button" className="text-btn" onClick={retellWord}>
                    重讲
                  </button>
                )}
              </div>
              {aiPanel}
              {aiNote && <p className="ai-note">{aiNote}</p>}
              <div className="headword">
                <h2 className="lemma jp" lang="ja">
                  {activeToken.lemma}
                </h2>
                <SpeakButton text={readingSpeech(shownReading, activeToken.lemma)} label="朗读" voiceURI={voiceOf(activeLine)} />
                <SlowReplay text={readingSpeech(shownReading, activeToken.lemma)} voiceURI={voiceOf(activeLine)} />
              </div>
              {shownReading && shownReading !== activeToken.lemma && (
                <p className="reading kana" lang="ja">
                  {shownReading}
                </p>
              )}
              <p className="pos-line">{entry?.pos || posLabel(activeToken.pos, activeToken.posDetail)}</p>
              {activeToken.surface !== activeToken.lemma && (
                <p className="surface-note">
                  句中写作<span className="jp" lang="ja">「{activeToken.surface}」</span>
                </p>
              )}
              {morph.lemma && (
                <p className="morph-line">
                  <span className="morph-label">原型</span>
                  <span className="jp" lang="ja">
                    {morph.lemma}
                  </span>
                  {morph.lemmaReading && (
                    <span className="kana" lang="ja">
                      {' '}
                      {morph.lemmaReading}
                    </span>
                  )}
                </p>
              )}
              {morph.conjugation && (
                <p className="morph-line">
                  <span className="morph-label">活用</span>
                  {morph.conjugation}
                </p>
              )}
              {morph.usage && (
                <p className="morph-line">
                  <span className="morph-label">句中用法</span>
                  {morph.usage}
                </p>
              )}
              <p className="meaning">{glossLine(activeToken, preferred?.meanings)}</p>
              {userEntry && <p className="known-note">{DICT_STATUS}</p>}
              {activeToken && !dictFormOpen && (
                <p className="known-row dict-actions">
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => rememberWord(shownReading, userEntry?.meaning || localMeaning)}
                  >
                    {dictionarySaveLabel(Boolean(userEntry))}
                  </button>
                  {userEntry && (
                    <button type="button" className="text-btn" onClick={forgetWord}>
                      {DICT_REMOVE}
                    </button>
                  )}
                </p>
              )}
              <p className="known-row">
                <button type="button" className="text-btn" onClick={() => library.setKnown(activeToken.lemma, !manualKnown)}>
                  {knownButtonLabel(manualKnown)}
                </button>
              </p>
              {knownNote && <p className="known-note">{knownNote}</p>}
              <p className="quote jp" lang="ja">
                <PhraseText text={savedCard && listedExamples(savedCard).length > 1 ? reviewSentence(savedCard) : activeLine.text} />
              </p>
              {shownHits.length > 0 && (
                <div className="elsewhere">
                  <p className="elsewhere-label">{elsewhereLabel(occurrences.length)}</p>
                  <ul className="elsewhere-list">
                    {shownHits.map((hit) => (
                      <li key={hit.line}>
                        <button type="button" className="elsewhere-hit" onClick={() => openOccurrence(hit.line)}>
                          {hit.speaker && (
                            <span className="elsewhere-speaker" lang="ja">
                              {hit.speaker}
                            </span>
                          )}
                          <span className="jp" lang="ja">
                            {hit.text}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {occurrences.length > shownHits.length && (
                    <button
                      type="button"
                      className="text-btn elsewhere-more"
                      onClick={() => setHitList({ key: selectionKey, open: true })}
                    >
                      {elsewhereMoreLabel(occurrences.length - shownHits.length)}
                    </button>
                  )}
                  {hitsOpen && occurrences.length > 3 && (
                    <button
                      type="button"
                      className="text-btn elsewhere-more"
                      onClick={() => setHitList({ key: selectionKey, open: false })}
                    >
                      收起
                    </button>
                  )}
                </div>
              )}
              {shownForeign.length > 0 && (
                <div className="elsewhere elsewhere-foreign">
                  <p className="elsewhere-label">{otherManuscriptLabel(foreignHits.length)}</p>
                  <ul className="elsewhere-list">
                    {shownForeign.map((hit) => (
                      <li key={hit.scriptId}>
                        <button
                          type="button"
                          className="elsewhere-hit"
                          onClick={() => openManuscriptHit(hit.scriptId, hit.line, activeToken?.lemma ?? '')}
                        >
                          <span className="elsewhere-title">
                            <span className="jp" lang="ja">
                              {hit.title}
                            </span>
                            <span className="elsewhere-count">×{hit.count}</span>
                          </span>
                          {hit.speaker && (
                            <span className="elsewhere-speaker" lang="ja">
                              {hit.speaker}
                            </span>
                          )}
                          <span className="jp" lang="ja">
                            {hit.text}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {foreignHits.length > shownForeign.length && (
                    <button
                      type="button"
                      className="text-btn elsewhere-more"
                      onClick={() => setForeignList({ key: selectionKey, open: true })}
                    >
                      {otherManuscriptMoreLabel(foreignHits.length - shownForeign.length)}
                    </button>
                  )}
                  {foreignOpen && foreignHits.length > 3 && (
                    <button
                      type="button"
                      className="text-btn elsewhere-more"
                      onClick={() => setForeignList({ key: selectionKey, open: false })}
                    >
                      收起
                    </button>
                  )}
                </div>
              )}
              <p className="gloss-speak">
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
                  voiceURI={voiceOf(activeLine)}
                />
                <SlowReplay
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
                  voiceURI={voiceOf(activeLine)}
                />
                {selected && (
                  <button type="button" className="text-btn" onClick={() => toggleLineTranslation(selected.line)}>
                    {translateButtonLabel(
                      translationOf(selected.line, activeLine.text)?.text &&
                        !translationOf(selected.line, activeLine.text)?.error
                        ? translationOf(selected.line, activeLine.text)?.hidden
                          ? 'hidden'
                          : 'shown'
                        : 'idle',
                    )}
                  </button>
                )}
              </p>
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
              {aiReady && aiSections ? (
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
              ) : (
                <p className="explain-body">{aiReady && aiPlain ? aiPlain : localExplanation}</p>
              )}
              {!wordSaved && activeToken && (
                <CardEdit
                  key={`${selectionKey}:${aiGloss ?? ''}`}
                  card={prefillNewWord({
                    tokenReading: activeToken.reading,
                    lexiconReading: entry?.reading,
                    dictionaryReading: userEntry?.reading
                      ? userEntry.reading
                      : activeToken.surface !== activeToken.lemma
                        ? entry?.reading
                        : undefined,
                    lexiconMeanings: userEntry?.meaning ? [userEntry.meaning] : cardMeaning ? [cardMeaning] : entry?.meanings,
                    localExplanation,
                  })}
                  submitLabel="加入卡片"
                  hideCancel
                  ink
                  onSave={(edits) => void save('word', edits)}
                  onChange={(fields) => {
                    meaningRef.current = fields.meaning
                    setPendingFields(fields)
                  }}
                  onCancel={() => undefined}
                  dict={{ saved: Boolean(userEntry), onSave: ({ reading, meaning }) => rememberWord(reading, meaning), onRemove: forgetWord }}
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
                  dict={{ saved: Boolean(userEntry), onSave: ({ reading, meaning }) => rememberWord(reading, meaning), onRemove: forgetWord }}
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
              <div className="kicker-row">
                <p className="kicker">旁注</p>
                <button
                  type="button"
                  className={aiOpen ? 'text-btn is-active' : 'text-btn'}
                  onClick={() => setAiOpen((value) => !value)}
                >
                  AI 接口
                </button>
              </div>
              {aiPanel}
              <p className="empty-lead">点一个词。</p>
              <p className="empty-note">读音写在这里。还没选的时候，台词自己站着。</p>
            </>
          )}
        </div>
      </aside>

    </div>
  )
}

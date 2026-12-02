import { browserPrefStore, currentSpeechRate } from './reviewPrefs.ts'
import { loadVoiceURI, resolveVoice } from './voice.ts'

export const SPEECH_LANG = 'ja-JP'

/** One slow replay. It does not replace the rate saved on this browser. */
export const SLOW_SPEECH_RATE = 0.8

export type SpeechUtterance = { text: string; lang: typeof SPEECH_LANG }

export type SpeechHooks = { onend?: () => void }

export type SpeechSink = {
  speak: (utterance: SpeechUtterance, hooks?: SpeechHooks) => void
  cancel?: () => void
}

export type SpeechPhase = { id: string | null }

export function speechLabel(idle: '朗读' | '读这句', phase: SpeechPhase, id: string): '朗读' | '读这句' | '停止' {
  return phase.id === id ? '停止' : idle
}

export function reduceSpeech(
  phase: SpeechPhase,
  action: { type: 'start'; id: string } | { type: 'stop' } | { type: 'end'; id: string },
): SpeechPhase {
  if (action.type === 'start') return { id: action.id }
  if (action.type === 'stop') return { id: null }
  if (action.type === 'end' && phase.id === action.id) return { id: null }
  return phase
}

const CLOSING = new Set(['。', '、', '！', '？', '…', '」', '』', '）', ')'])

export function isClosingMark(surface: string): boolean {
  const chars = [...surface]
  return chars.length > 0 && chars.every((char) => CLOSING.has(char))
}

/** Keep a closing mark with the previous word so 。 is not a line by itself. */
export function closingMarkGroups(surfaces: string[]): number[][] {
  const groups: number[][] = []
  surfaces.forEach((surface, index) => {
    const prev = groups[groups.length - 1]
    if (prev && isClosingMark(surface)) prev.push(index)
    else groups.push([index])
  })
  return groups
}

/** The ruby reading, so the voice does not pick another reading of the same kanji. */
export function readingSpeech(reading: string, written = ''): string {
  const spoken = reading.trim()
  if (spoken) return spoken
  return written.trim()
}

/** Stage directions are wrapped in fullwidth parentheses. The ja-JP voice speaks those marks. */
export function withoutWrappingParens(text: string): string {
  const trimmed = text.trim()
  if (trimmed.startsWith('（') && trimmed.endsWith('）')) {
    const inner = trimmed.slice(1, -1).trim()
    if (inner) return inner
  }
  return trimmed
}

export function speechRequest(text: string, available: boolean): SpeechUtterance | null {
  const trimmed = withoutWrappingParens(text)
  if (!available || !trimmed) return null
  return { text: trimmed, lang: SPEECH_LANG }
}

export function canSpeak(sink: SpeechSink | null | undefined): sink is SpeechSink {
  return Boolean(sink && typeof sink.speak === 'function')
}

export function stopSpeech(sink: SpeechSink | null | undefined): void {
  if (!sink || typeof sink.cancel !== 'function') return
  try {
    sink.cancel()
  } catch {
    /* the voice is already gone */
  }
}

/** Card and mode changes stop speech. The first sight of a card does not. */
export function reviewSpeechChange(
  prev: { cardId: string; mode: string } | null,
  next: { cardId: string; mode: string },
): 'card' | 'mode' | null {
  if (!prev) return null
  if (prev.cardId !== next.cardId) return 'card'
  if (prev.mode !== next.mode) return 'mode'
  return null
}

export function writeUtterance(
  target: { text: string; lang: string; rate: number; voice?: { voiceURI: string } | null },
  utterance: SpeechUtterance,
  rate: number,
  voice: { voiceURI: string } | null = null,
): void {
  target.text = utterance.text
  target.lang = utterance.lang
  target.rate = rate
  if (voice) target.voice = voice
}

export function speakText(sink: SpeechSink | null | undefined, text: string, hooks?: SpeechHooks): boolean {
  const request = speechRequest(text, canSpeak(sink))
  if (!request || !sink) return false
  stopSpeech(sink)
  try {
    sink.speak(request, hooks)
    return true
  } catch {
    return false
  }
}

let phase: SpeechPhase = { id: null }
const listeners = new Set<() => void>()

export function getSpeechPhase(): SpeechPhase {
  return phase
}

export function resetSpeechPhase(): void {
  phase = { id: null }
  listeners.forEach((listener) => listener())
}

export function subscribeSpeech(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setPhase(next: SpeechPhase) {
  phase = next
  listeners.forEach((listener) => listener())
}

export function playSpeech(id: string, sink: SpeechSink | null | undefined, text: string): boolean {
  if (!speechRequest(text, canSpeak(sink))) return false
  setPhase(reduceSpeech(phase, { type: 'start', id }))
  const ok = speakText(sink, text, { onend: () => endSpeech(id) })
  if (!ok) {
    setPhase({ id: null })
    return false
  }
  return true
}

export function haltSpeech(sink: SpeechSink | null | undefined): void {
  stopSpeech(sink)
  setPhase(reduceSpeech(phase, { type: 'stop' }))
}

export function endSpeech(id: string): void {
  setPhase(reduceSpeech(phase, { type: 'end', id }))
}

/** A preferred URI wins when that Japanese voice is still installed. Otherwise the global voice. */
export function browserSpeech(preferred?: string, rate?: number): SpeechSink | null {
  if (typeof window === 'undefined') return null
  const synth = window.speechSynthesis
  if (!synth || typeof synth.speak !== 'function' || typeof SpeechSynthesisUtterance === 'undefined') return null
  return {
    cancel: () => synth.cancel(),
    speak: (utterance, hooks) => {
      try {
        const next = new SpeechSynthesisUtterance(utterance.text)
        let voice = null
        try {
          const installed = synth.getVoices?.() ?? []
          const globalURI = loadVoiceURI(browserPrefStore())
          const wanted = preferred == null ? globalURI : preferred
          voice = resolveVoice(installed, wanted) ?? (preferred == null ? null : resolveVoice(installed, globalURI))
        } catch {
          voice = null
        }
        writeUtterance(next, utterance, rate ?? currentSpeechRate(), voice)
        next.onend = () => hooks?.onend?.()
        synth.speak(next)
      } catch {
        hooks?.onend?.()
      }
    },
  }
}

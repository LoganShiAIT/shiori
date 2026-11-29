export const SPEECH_LANG = 'ja-JP'

export type SpeechUtterance = { text: string; lang: typeof SPEECH_LANG }

export type SpeechSink = {
  speak: (utterance: SpeechUtterance) => void
  cancel?: () => void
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

export function speechRequest(text: string, available: boolean): SpeechUtterance | null {
  const trimmed = text.trim()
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

export function speakText(sink: SpeechSink | null | undefined, text: string): boolean {
  const request = speechRequest(text, canSpeak(sink))
  if (!request || !sink) return false
  stopSpeech(sink)
  try {
    sink.speak(request)
    return true
  } catch {
    return false
  }
}

export function browserSpeech(): SpeechSink | null {
  if (typeof window === 'undefined') return null
  const synth = window.speechSynthesis
  if (!synth || typeof synth.speak !== 'function' || typeof SpeechSynthesisUtterance === 'undefined') return null
  return {
    cancel: () => synth.cancel(),
    speak: (utterance) => {
      const next = new SpeechSynthesisUtterance(utterance.text)
      next.lang = utterance.lang
      synth.speak(next)
    },
  }
}

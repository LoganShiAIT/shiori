import { useEffect, useState } from 'react'
import {
  SLOW_SPEECH_RATE,
  browserSpeech,
  canSpeak,
  getSpeechPhase,
  haltSpeech,
  playSpeech,
  speakText,
  speechLabel,
  speechRequest,
  subscribeSpeech,
} from '../lib/speech.ts'

export function SpeakButton({ text, label, voiceURI = '' }: { text: string; label: '朗读' | '读这句'; voiceURI?: string }) {
  const sink = browserSpeech(voiceURI)
  const id = `${label}:${text}`
  const [phase, setPhase] = useState(getSpeechPhase())
  useEffect(() => subscribeSpeech(() => setPhase(getSpeechPhase())), [])
  if (!speechRequest(text, canSpeak(sink))) return null
  const playing = phase.id === id
  return (
    <button
      type="button"
      className="text-btn speak"
      onClick={() => {
        if (playing) haltSpeech(sink)
        else playSpeech(id, sink, text)
      }}
    >
      {speechLabel(label, phase, id)}
    </button>
  )
}

/** Reads once at 0.8×. The saved rate stays where the reader left it. */
export function SlowReplay({ text, voiceURI = '' }: { text: string; voiceURI?: string }) {
  const sink = browserSpeech(voiceURI, SLOW_SPEECH_RATE)
  if (!speechRequest(text, canSpeak(sink))) return null
  return (
    <button
      type="button"
      className="text-btn"
      onClick={() => {
        try {
          speakText(sink, text)
        } catch {
          /* this browser has no voice */
        }
      }}
    >
      慢速再听
    </button>
  )
}

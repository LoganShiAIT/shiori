import { useEffect, useState } from 'react'
import {
  browserSpeech,
  canSpeak,
  getSpeechPhase,
  haltSpeech,
  playSpeech,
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

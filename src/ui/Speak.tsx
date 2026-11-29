import { browserSpeech, canSpeak, speakText, speechRequest } from '../lib/speech.ts'

export function SpeakButton({ text, label }: { text: string; label: string }) {
  const sink = browserSpeech()
  if (!speechRequest(text, canSpeak(sink))) return null
  return (
    <button type="button" className="text-btn speak" onClick={() => speakText(sink, text)}>
      {label}
    </button>
  )
}

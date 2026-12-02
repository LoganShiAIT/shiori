import type { PrefStore } from './reviewPrefs.ts'

export type VoiceOption = {
  name: string
  lang: string
  voiceURI: string
}

const STORAGE_KEY = 'shiori.voice'

export const DEFAULT_VOICE_LABEL = '系统默认'

export function isJapaneseVoice(voice: { lang: string }): boolean {
  const lang = voice.lang.trim().toLowerCase().replace(/_/g, '-')
  return lang === 'ja' || lang.startsWith('ja-')
}

export function japaneseVoices<T extends { lang: string }>(voices: readonly T[]): T[] {
  return voices.filter((voice) => isJapaneseVoice(voice))
}

/** An empty string is the system voice. A missing or unknown URI falls back to it. */
export function loadVoiceURI(store: PrefStore | null): string {
  if (!store) return ''
  return store.getItem(STORAGE_KEY)?.trim() ?? ''
}

export function saveVoiceURI(store: PrefStore | null, voiceURI: string): string {
  const next = voiceURI.trim()
  store?.setItem(STORAGE_KEY, next)
  return next
}

export function resolveVoice<T extends { lang: string; voiceURI: string }>(voices: readonly T[], voiceURI: string): T | null {
  const wanted = voiceURI.trim()
  if (!wanted) return null
  return japaneseVoices(voices).find((voice) => voice.voiceURI === wanted) ?? null
}

export function listJapaneseVoices(): VoiceOption[] {
  if (typeof window === 'undefined') return []
  const synth = window.speechSynthesis
  if (!synth || typeof synth.getVoices !== 'function') return []
  try {
    return japaneseVoices(synth.getVoices()).map((voice) => ({
      name: voice.name.trim() || voice.voiceURI,
      lang: voice.lang,
      voiceURI: voice.voiceURI,
    }))
  } catch {
    return []
  }
}

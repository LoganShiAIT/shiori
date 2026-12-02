export const VOICE_CAST_LABEL = '角色音色'
export const NO_JA_VOICES = '这台浏览器还没有日语音色。'

const STORAGE_KEY = 'shiori.characterVoices'

type PrefStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** script id → speaker → voiceURI. An empty URI means the global voice. */
export type CharacterVoices = Record<string, Record<string, string>>

export function normalizeCharacterVoices(value: unknown): CharacterVoices {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const book: CharacterVoices = {}
  for (const [scriptId, cast] of Object.entries(value as Record<string, unknown>)) {
    const id = scriptId.trim()
    if (!id || !cast || typeof cast !== 'object' || Array.isArray(cast)) continue
    const voices: Record<string, string> = {}
    for (const [name, uri] of Object.entries(cast as Record<string, unknown>)) {
      const speaker = name.trim()
      if (!speaker || typeof uri !== 'string') continue
      const voice = uri.trim()
      if (!voice) continue
      voices[speaker] = voice
    }
    if (Object.keys(voices).length > 0) book[id] = voices
  }
  return book
}

export function loadCharacterVoices(store: PrefStore | null): CharacterVoices {
  if (!store) return {}
  try {
    return normalizeCharacterVoices(JSON.parse(store.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    return {}
  }
}

export function saveCharacterVoices(store: PrefStore | null, book: CharacterVoices): CharacterVoices {
  const next = normalizeCharacterVoices(book)
  store?.setItem(STORAGE_KEY, JSON.stringify(next))
  return next
}

/** A blank voice returns this character to the global default. */
export function assignCharacterVoice(
  book: CharacterVoices,
  scriptId: string,
  speaker: string,
  voiceURI: string,
): CharacterVoices {
  const id = scriptId.trim()
  const name = speaker.trim()
  const current = normalizeCharacterVoices(book)
  if (!id || !name) return current
  const cast = { ...(current[id] ?? {}) }
  const voice = voiceURI.trim()
  if (voice) cast[name] = voice
  else delete cast[name]
  const next = { ...current }
  if (Object.keys(cast).length === 0) delete next[id]
  else next[id] = cast
  return next
}

export function assignedVoice(book: CharacterVoices, scriptId: string | undefined, speaker: string | undefined): string {
  const id = scriptId?.trim() ?? ''
  const name = speaker?.trim() ?? ''
  if (!id || !name) return ''
  return normalizeCharacterVoices(book)[id]?.[name] ?? ''
}

export function voiceForReview(
  book: CharacterVoices,
  card: {
    speaker?: string
    scriptId?: string
    sentence?: string
    examples?: readonly { sentence: string; speaker?: string; scriptId?: string }[]
  },
): string {
  const sentence = card.sentence ?? ''
  const example = card.examples?.find((item) => item.sentence === sentence)
  const speaker = example ? (example.speaker ?? '') : (card.speaker ?? '')
  const scriptId = example?.scriptId || card.scriptId || ''
  return assignedVoice(book, scriptId, speaker)
}

/** Incoming assignments win for the same character. Other manuscripts stay. */
export function mergeCharacterVoices(
  local: CharacterVoices | undefined,
  incoming: CharacterVoices | undefined,
): CharacterVoices {
  const merged = normalizeCharacterVoices(local)
  for (const [id, cast] of Object.entries(normalizeCharacterVoices(incoming))) {
    merged[id] = { ...(merged[id] ?? {}), ...cast }
  }
  return normalizeCharacterVoices(merged)
}

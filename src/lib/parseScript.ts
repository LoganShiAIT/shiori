export type ScriptLine =
  | { type: 'direction'; text: string }
  | { type: 'speech'; speaker: string; text: string }
  | { type: 'prose'; text: string }

const SPEAKER = /^([^：:（）()\s]{1,16})[：:](.+)$/

export function parseScript(raw: string): ScriptLine[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  return lines.map((line) => {
    const wrapped = line.match(/^（(.+)）$/) ?? line.match(/^\((.+)\)$/)
    if (wrapped?.[1]) {
      const inner = wrapped[1].trim()
      return { type: 'direction', text: `（${inner}）` }
    }
    const speech = line.match(SPEAKER)
    const speaker = speech?.[1]
    const said = speech?.[2]
    if (speaker && said && !speaker.includes('、')) {
      return { type: 'speech', speaker, text: said.trim() }
    }
    return { type: 'prose', text: line }
  })
}

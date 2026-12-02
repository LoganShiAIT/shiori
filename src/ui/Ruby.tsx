import { clozeSentenceBreak, clozeTokenMarks, type ClozeSpan } from '../lib/cloze.ts'
import { reviewRuby, type FuriganaMode } from '../lib/furiganaMode.ts'
import type { AnalyzedToken } from '../lib/tokens.ts'
import { phraseGroups } from '../lib/wrap.ts'

export function RubyLine({
  tokens,
  selected,
  saved,
  known,
  furigana = 'all',
  blank = null,
  onSelect,
}: {
  tokens: AnalyzedToken[]
  selected: number | null
  saved?: ReadonlySet<string>
  known?: ReadonlySet<string>
  furigana?: FuriganaMode
  blank?: ClozeSpan | null
  onSelect: (index: number) => void
}) {
  const surfaces = tokens.map((token) => token.surface)
  const groups = phraseGroups(surfaces)
  const marks = clozeTokenMarks(surfaces, blank ?? null)
  const breakAt = clozeSentenceBreak(surfaces.join(''), blank)
  const groupEnds: number[] = []
  let cursor = 0
  for (const group of groups) {
    cursor += group.indexes.reduce((sum, index) => sum + (surfaces[index]?.length ?? 0), 0)
    groupEnds.push(cursor)
  }
  return (
    <span className="ruby-line" lang="ja">
      {groups.map((group, groupIndex) => {
        const nodes = group.indexes.map((index) => {
          const token = tokens[index]
          if (!token) return null
          const mark = marks[index] ?? 'text'
          if (mark === 'skip') return null
          if (mark === 'blank') return <span key={index} className="blank" />
          const rubyOn = reviewRuby(mark, furigana, token.lemma, known ?? saved ?? new Set())
          const body = token.segments.map((segment, segIndex) =>
            segment.ruby && rubyOn ? (
              <ruby key={segIndex}>
                {segment.text}
                <rt>{segment.ruby}</rt>
              </ruby>
            ) : (
              <span key={segIndex}>{segment.text}</span>
            ),
          )
          if (!token.clickable) {
            return <span key={index}>{body}</span>
          }
          return (
            <button
              key={index}
              type="button"
              className={
                selected === index ? 'token is-selected' : saved?.has(token.lemma) ? 'token is-saved' : 'token'
              }
              onClick={() => onSelect(index)}
            >
              {body}
            </button>
          )
        })
        const ownSentence = breakAt != null && groupEnds[groupIndex] === breakAt
        if (!group.keep && !ownSentence) return nodes
        return (
          <span key={group.indexes[0]} className="keep-end">
            {nodes}
            {ownSentence ? <br /> : null}
          </span>
        )
      })}
    </span>
  )
}

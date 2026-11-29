import { showRuby, type FuriganaMode } from '../lib/furiganaMode.ts'
import type { AnalyzedToken } from '../lib/tokens.ts'
import { phraseGroups } from '../lib/wrap.ts'

export function RubyLine({
  tokens,
  selected,
  saved,
  furigana = 'all',
  onSelect,
}: {
  tokens: AnalyzedToken[]
  selected: number | null
  saved?: ReadonlySet<string>
  furigana?: FuriganaMode
  onSelect: (index: number) => void
}) {
  const groups = phraseGroups(tokens.map((token) => token.surface))
  return (
    <span className="ruby-line" lang="ja">
      {groups.map((group) => {
        const nodes = group.indexes.map((index) => {
          const token = tokens[index]
          if (!token) return null
          const rubyOn = showRuby(furigana, token.lemma, saved ?? new Set())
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
        if (!group.keep) return nodes
        return (
          <span key={group.indexes[0]} className="keep-end">
            {nodes}
          </span>
        )
      })}
    </span>
  )
}

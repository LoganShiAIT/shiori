import type { AnalyzedToken } from '../lib/tokens.ts'

export function RubyLine({
  tokens,
  selected,
  saved,
  onSelect,
}: {
  tokens: AnalyzedToken[]
  selected: number | null
  saved?: ReadonlySet<string>
  onSelect: (index: number) => void
}) {
  return (
    <span className="ruby-line" lang="ja">
      {tokens.map((token, index) => {
        const body = token.segments.map((segment, segIndex) =>
          segment.ruby ? (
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
      })}
    </span>
  )
}

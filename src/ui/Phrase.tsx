import { clozeSentenceBreak, type ClozeSpan } from '../lib/cloze.ts'
import { balancedPieces } from '../lib/wrap.ts'

export function PhraseText({ text, blank }: { text: string; blank?: ClozeSpan | null }) {
  const pieces = balancedPieces(text)
  const breakAt = clozeSentenceBreak(text, blank ?? null)
  let at = 0
  return (
    <>
      {pieces.map((piece) => {
        const start = at
        const end = at + piece.length
        at = end
        const overlaps = blank && blank.start < end && blank.end > start
        const ownSentence = breakAt != null && end === breakAt
        return (
          <span key={start} className="keep-end">
            {overlaps && blank ? (
              <>
                {text.slice(start, Math.max(start, blank.start))}
                <span className="blank" />
                {text.slice(Math.min(end, blank.end), end)}
              </>
            ) : (
              piece
            )}
            {ownSentence ? <br /> : null}
          </span>
        )
      })}
    </>
  )
}

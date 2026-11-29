import { useState } from 'react'
import { type CardEdits } from '../lib/cards.ts'

export function CardEdit({
  card,
  onSave,
  onCancel,
}: {
  card: { reading: string; meaning: string; note?: string }
  onSave: (edits: CardEdits) => void
  onCancel: () => void
}) {
  const [reading, setReading] = useState(card.reading)
  const [meaning, setMeaning] = useState(card.meaning)
  const [note, setNote] = useState(card.note ?? '')

  return (
    <form
      className="inline-edit"
      onSubmit={(event) => {
        event.preventDefault()
        onSave({ reading, meaning, note })
      }}
    >
      <label>
        读音
        <input className="quiet-input kana" lang="ja" value={reading} onChange={(event) => setReading(event.target.value)} />
      </label>
      <label>
        释义
        <textarea className="quiet-input" rows={2} value={meaning} onChange={(event) => setMeaning(event.target.value)} />
      </label>
      <label>
        笔记
        <textarea className="quiet-input" rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <span className="edit-actions">
        <button type="submit" className="text-btn">
          保存
        </button>
        <button type="button" className="text-btn" onClick={onCancel}>
          取消
        </button>
      </span>
    </form>
  )
}

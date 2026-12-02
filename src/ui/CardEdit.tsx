import { useEffect, useState } from 'react'
import { editKeyAction, type CardEdits } from '../lib/cards.ts'
import { DICT_REMOVE, dictionarySaveLabel } from '../lib/userDict.ts'

export function CardEdit({
  card,
  onSave,
  onCancel,
  onChange,
  submitLabel = '保存',
  hideCancel = false,
  ink = false,
  extraLabel,
  onExtra,
  dict,
}: {
  card: { reading: string; meaning: string; note?: string }
  onSave: (edits: CardEdits) => void
  onCancel: () => void
  onChange?: (edits: CardEdits) => void
  submitLabel?: string
  hideCancel?: boolean
  ink?: boolean
  extraLabel?: string
  onExtra?: (edits: CardEdits) => void
  dict?: {
    saved: boolean
    onSave: (edits: { reading: string; meaning: string }) => void
    onRemove: () => void
  }
}) {
  const [reading, setReading] = useState(card.reading)
  const [meaning, setMeaning] = useState(card.meaning)
  const [note, setNote] = useState(card.note ?? '')

  useEffect(() => {
    onChange?.({ reading, meaning, note })
  }, [reading, meaning, note, onChange])

  function reset() {
    setReading(card.reading)
    setMeaning(card.meaning)
    setNote(card.note ?? '')
  }

  return (
    <form
      className="inline-edit"
      onSubmit={(event) => {
        event.preventDefault()
        onSave({ reading, meaning, note })
      }}
      onKeyDown={(event) => {
        const field = (event.target as HTMLElement).dataset.field ?? ''
        const action = editKeyAction(event.key, field)
        if (action === 'cancel') {
          event.preventDefault()
          if (hideCancel) reset()
          else onCancel()
        }
        if (action === 'save') {
          event.preventDefault()
          onSave({ reading, meaning, note })
        }
      }}
    >
      <label>
        读音
        <input
          className="quiet-input kana"
          lang="ja"
          data-field="reading"
          value={reading}
          onChange={(event) => setReading(event.target.value)}
        />
      </label>
      <label>
        释义
        <textarea
          className="quiet-input"
          rows={2}
          data-field="meaning"
          value={meaning}
          onChange={(event) => setMeaning(event.target.value)}
        />
      </label>
      {dict && (
        <p className="known-row dict-actions">
          <button type="button" className="text-btn" onClick={() => dict.onSave({ reading, meaning })}>
            {dictionarySaveLabel(dict.saved)}
          </button>
          {dict.saved && (
            <button type="button" className="text-btn" onClick={dict.onRemove}>
              {DICT_REMOVE}
            </button>
          )}
        </p>
      )}
      <label>
        笔记
        <textarea
          className="quiet-input"
          rows={2}
          data-field="note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <span className={ink ? 'actions' : 'edit-actions'}>
        <button type="submit" className={ink ? 'action is-ink' : 'text-btn'}>
          {submitLabel}
        </button>
        {extraLabel && onExtra && (
          <button type="button" className="action" onClick={() => onExtra({ reading, meaning, note })}>
            {extraLabel}
          </button>
        )}
        {!hideCancel && (
          <button type="button" className="text-btn" onClick={onCancel}>
            取消
          </button>
        )}
      </span>
    </form>
  )
}

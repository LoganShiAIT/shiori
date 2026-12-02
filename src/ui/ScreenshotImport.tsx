import { useEffect, useRef, useState } from 'react'
import { OCR_NEEDS_MODEL, OCR_READING, isScreenshotFile } from '../lib/ocr.ts'
import { createVisionOcr } from '../lib/ports.ts'
import type { AiEnv, AiSettings } from '../lib/aiExplain.ts'

export function ScreenshotImport({
  open,
  canAppend,
  saved,
  env,
  onOpenAi,
  onCommit,
}: {
  open: boolean
  canAppend: boolean
  saved: AiSettings | null
  env: AiEnv
  onOpenAi: () => void
  onCommit: (text: string, mode: 'new' | 'append') => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const previewRef = useRef<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [text, setText] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  useEffect(() => {
    if (!open) return
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      const file = [...(event.clipboardData?.items ?? [])].find((item) => item.type.startsWith('image/'))?.getAsFile()
      if (!file) return
      event.preventDefault()
      void take(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [open, saved, env.apiKey, env.baseUrl, env.model])

  async function take(file: File) {
    if (!isScreenshotFile(file)) {
      setText(null)
      setStatus('只读 png、jpg 或 webp。')
      return
    }
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    const url = URL.createObjectURL(file)
    previewRef.current = url
    setPreview(url)
    setText(null)
    setBusy(true)
    setStatus(OCR_READING)
    try {
      const recognized = await createVisionOcr(saved, env).recognize(file)
      setText(recognized)
      setStatus('已读出')
    } catch (error) {
      setText(null)
      setStatus(error instanceof Error ? error.message : '这张图没有读出来。')
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <div className="ocr-panel">
      <div className="hook-row">
        <button type="button" className="text-btn" onClick={() => fileRef.current?.click()}>
          选择图片
        </button>
        <span className="ai-note">也可以在这里粘贴截图</span>
        <input
          ref={fileRef}
          className="file-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          aria-label="选择游戏截图"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void take(file)
          }}
        />
      </div>
      {preview && <img className="ocr-preview" src={preview} alt="" />}
      {status && <p className="ai-note">{status}</p>}
      {status === OCR_NEEDS_MODEL && (
        <button type="button" className="text-btn" onClick={onOpenAi}>
          打开 AI 接口
        </button>
      )}
      {text && <p className="ocr-lines jp" lang="ja">{text}</p>}
      {text && (
        <div className="hook-row">
          <button type="button" className="text-btn" disabled={busy} onClick={() => onCommit(text, 'new')}>
            读成新稿
          </button>
          {canAppend && (
            <button type="button" className="text-btn" disabled={busy} onClick={() => onCommit(text, 'append')}>
              接到此稿
            </button>
          )}
        </div>
      )}
    </div>
  )
}

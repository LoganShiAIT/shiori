import { useState } from 'react'
import { testAiConnection, type AiSettings } from '../lib/aiExplain.ts'

export function AiSettingsPanel({
  initial,
  onSave,
  onClear,
}: {
  initial: AiSettings
  onSave: (settings: AiSettings) => void
  onClear: () => void
}) {
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl)
  const [model, setModel] = useState(initial.model)
  const [apiKey, setApiKey] = useState(initial.apiKey)
  const [note, setNote] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)

  function current(): AiSettings {
    return { baseUrl, model, apiKey }
  }

  return (
    <form
      className="ai-panel"
      onSubmit={(event) => {
        event.preventDefault()
        onSave(current())
        setNote('已记下。')
      }}
    >
      <label>
        接口地址
        <input
          className="quiet-input"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          placeholder="https://api.openai.com/v1"
          value={baseUrl}
          onChange={(event) => setBaseUrl(event.target.value)}
        />
      </label>
      <label>
        模型
        <input
          className="quiet-input"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          placeholder="gpt-4o-mini"
          value={model}
          onChange={(event) => setModel(event.target.value)}
        />
      </label>
      <label>
        密钥
        <input
          className="quiet-input"
          type="password"
          spellCheck={false}
          autoComplete="off"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
        />
      </label>
      <p className="ai-note">仅保存在当前浏览器，不经第三方服务器</p>
      <div className="ai-actions">
        <button type="submit" className="text-btn">
          保存
        </button>
        <button
          type="button"
          className="text-btn"
          disabled={testing}
          onClick={() => {
            setTesting(true)
            setNote(null)
            void testAiConnection(current())
              .then((result) => setNote(result.message))
              .finally(() => setTesting(false))
          }}
        >
          测试连接
        </button>
        <button
          type="button"
          className="text-btn"
          onClick={() => {
            setBaseUrl('')
            setModel('')
            setApiKey('')
            setNote(null)
            onClear()
          }}
        >
          清除
        </button>
      </div>
      {note && <p className="ai-note">{note}</p>}
    </form>
  )
}

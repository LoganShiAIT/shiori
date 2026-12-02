import { useEffect, useRef, useState } from 'react'
import { browserClipboard } from '../lib/ports.ts'
import {
  DEFAULT_SOCKET_URL,
  clipboardWatchFailure,
  isSocketUrl,
  socketDataText,
  hookPayloadToRaw,
} from '../lib/gameImport.ts'

const POLL_MS = 800

type SocketHandle = {
  socket: WebSocket
  intentional: boolean
  opened: boolean
}

export function GameHookPanel({
  open,
  canRestart,
  onText,
  onSanitize,
  onRestart,
  onOpen,
}: {
  open: boolean
  canRestart: boolean
  onText: (raw: string, manual: boolean) => string | null
  onSanitize: (value: boolean) => void
  onRestart: () => void
  onOpen: () => void
}) {
  const [phase, setPhase] = useState<'idle' | 'listening' | 'paused'>('idle')
  const [fault, setFault] = useState<string | null>(null)
  const [sanitize, setSanitize] = useState(false)
  const [draft, setDraft] = useState('')
  const [socketUrl, setSocketUrl] = useState(DEFAULT_SOCKET_URL)
  const [socketState, setSocketState] = useState<'未连接' | '已连接' | '连接失败'>('未连接')
  const onTextRef = useRef(onText)
  const onOpenRef = useRef(onOpen)
  const socketRef = useRef<SocketHandle | null>(null)
  useEffect(() => {
    onTextRef.current = onText
    onOpenRef.current = onOpen
  }, [onText, onOpen])

  useEffect(() => {
    if (phase !== 'listening') return
    let stop = false
    let pending = false
    const tick = async () => {
      if (stop || pending || document.hidden) return
      pending = true
      try {
        const text = await browserClipboard().readText()
        if (stop) return
        onTextRef.current(text, false)
        setFault(null)
      } catch (error) {
        if (stop) return
        setPhase('idle')
        setFault(clipboardWatchFailure(error))
        onOpenRef.current()
      } finally {
        pending = false
      }
    }
    void tick()
    const timer = window.setInterval(() => void tick(), POLL_MS)
    const onVisible = () => {
      if (!document.hidden) void tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stop = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [phase])

  useEffect(() => {
    return () => {
      const current = socketRef.current
      socketRef.current = null
      if (!current) return
      current.intentional = true
      current.socket.close()
    }
  }, [])

  function disconnect() {
    const current = socketRef.current
    socketRef.current = null
    setSocketState('未连接')
    if (!current) return
    current.intentional = true
    current.socket.close()
  }

  function connect() {
    const url = socketUrl.trim()
    if (!isSocketUrl(url)) {
      disconnect()
      setSocketState('连接失败')
      return
    }
    disconnect()
    let socket: WebSocket
    try {
      socket = new WebSocket(url)
    } catch {
      setSocketState('连接失败')
      return
    }
    const handle: SocketHandle = { socket, intentional: false, opened: false }
    socketRef.current = handle
    socket.addEventListener('open', () => {
      if (socketRef.current !== handle) return
      handle.opened = true
      setSocketState('已连接')
    })
    socket.addEventListener('message', (event) => {
      if (socketRef.current !== handle) return
      void socketDataText(event.data).then((data) => {
        if (!data || socketRef.current !== handle) return
        const raw = hookPayloadToRaw(data)
        if (!raw) return
        onTextRef.current(raw, false)
      })
    })
    socket.addEventListener('error', () => {
      if (socketRef.current !== handle || handle.opened) return
      setSocketState('连接失败')
    })
    socket.addEventListener('close', () => {
      if (socketRef.current !== handle) return
      socketRef.current = null
      setSocketState(handle.intentional || handle.opened ? '未连接' : '连接失败')
    })
  }

  function submitManual() {
    const message = onTextRef.current(draft, true)
    setFault(message)
    if (!message) setDraft('')
  }

  function chooseSanitize(next: boolean) {
    setSanitize(next)
    onSanitize(next)
  }

  if (!open) return null

  const status = fault ?? (phase === 'listening' ? '正在听剪贴板' : phase === 'paused' ? '已暂停' : null)

  return (
    <div className="hook-panel">
      <div className="hook-row">
        <button type="button" className="text-btn" onClick={() => (phase === 'listening' ? setPhase('paused') : setPhase('listening'))}>
          {phase === 'listening' ? '暂停' : '开始'}
        </button>
        {status && <span className="hook-note">{status}</span>}
        <p className="ruby-switch">
          <span>重复字</span>
          <button type="button" className={sanitize ? 'scope-btn' : 'scope-btn is-active'} onClick={() => chooseSanitize(false)}>
            关
          </button>
          <span className="scope-dot">·</span>
          <button type="button" className={sanitize ? 'scope-btn is-active' : 'scope-btn'} onClick={() => chooseSanitize(true)}>
            开
          </button>
        </p>
        {canRestart && (
          <button type="button" className="text-btn" onClick={onRestart}>
            另起一篇
          </button>
        )}
      </div>
      {sanitize && <p className="hook-note">只收成片的重复。叠词留着。</p>}
      <div className="hook-row">
        <input
          className="quiet-input hook-line jp"
          lang="ja"
          spellCheck={false}
          aria-label="贴一行台词"
          placeholder="贴一行台词"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            submitManual()
          }}
        />
        <button type="button" className="text-btn" onClick={submitManual}>
          记入
        </button>
      </div>
      <div className="hook-row hook-socket">
        <span className="hook-note">本机</span>
        <input
          className="quiet-input hook-url"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="本机 WebSocket"
          value={socketUrl}
          onChange={(event) => setSocketUrl(event.target.value)}
        />
        <button type="button" className="text-btn" onClick={() => (socketState === '已连接' ? disconnect() : connect())}>
          {socketState === '已连接' ? '断开' : '连接'}
        </button>
        <span className="hook-note">{socketState}</span>
      </div>
    </div>
  )
}

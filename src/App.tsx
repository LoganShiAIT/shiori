import { useCallback, useEffect, useRef, useState } from 'react'
import { SKIP_LABEL, prefersReducedMotion, scrollBehavior } from './lib/motion.ts'
import { browserPrefStore } from './lib/reviewPrefs.ts'
import { shortcutKey } from './lib/shortcuts.ts'
import { applyTheme, loadTheme, saveTheme, themeLabel, type PaperTheme } from './lib/theme.ts'
import { useLibrary } from './state/library.tsx'
import { Decks } from './ui/Decks.tsx'
import { Reader } from './ui/Reader.tsx'
import { Review } from './ui/Review.tsx'
import { Shortcuts } from './ui/Shortcuts.tsx'

function useRoute() {
  const [href, setHref] = useState(() => window.location.pathname + window.location.search)
  useEffect(() => {
    const onPop = () => setHref(window.location.pathname + window.location.search)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const go = useCallback((to: string) => {
    const next = to.startsWith('/') ? to : `/${to}`
    window.history.pushState({}, '', next)
    setHref(next)
  }, [])
  const path = href.split('?')[0] || '/'
  return { path, go }
}

export default function App() {
  const { path, go } = useRoute()
  const library = useLibrary()
  const screen = path === '/review' ? 'review' : path === '/decks' ? 'decks' : 'read'
  const [theme, setTheme] = useState<PaperTheme>(() => loadTheme(browserPrefStore()))
  const [helpOpen, setHelpOpen] = useState(false)
  const helpRef = useRef(helpOpen)
  helpRef.current = helpOpen

  useEffect(() => {
    applyTheme(theme, document.documentElement)
  }, [theme])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement | null)?.tagName
      const open = helpRef.current
      if (open) {
        const name = tag?.toUpperCase() ?? ''
        if (name === 'INPUT' || name === 'TEXTAREA' || name === 'SELECT') return
        event.preventDefault()
        event.stopPropagation()
        const action = shortcutKey(event.key, tag, true)
        if (action === 'toggle' || action === 'close') setHelpOpen(false)
        return
      }
      if (shortcutKey(event.key, tag, false) !== 'toggle') return
      event.preventDefault()
      event.stopPropagation()
      setHelpOpen(true)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  useEffect(() => {
    const titles = { read: '阅读 · 栞', review: '复习 · 栞', decks: '牌组 · 栞' } as const
    document.title = titles[screen]
  }, [screen])

  return (
    <div className="frame">
      <a
        className="skip-link"
        href="#content"
        onClick={(event) => {
          const target = document.getElementById('content')
          if (!target) return
          event.preventDefault()
          target.focus()
          target.scrollIntoView({ behavior: scrollBehavior(prefersReducedMotion()), block: 'start' })
        }}
      >
        {SKIP_LABEL}
      </a>
      <header className="topbar">
        <a
          className="wordmark"
          href="/"
          onClick={(event) => {
            event.preventDefault()
            go('/')
          }}
        >
          <span className="wordmark-kanji">栞</span>
          <span className="wordmark-en">Shiori</span>
        </a>
        <nav className="navs" aria-label="页面">
          <button type="button" className={screen === 'read' ? 'nav is-active' : 'nav'} onClick={() => go('/')}>
            阅读
          </button>
          <button type="button" className={screen === 'review' ? 'nav is-active' : 'nav'} onClick={() => go('/review')}>
            复习
          </button>
          <button type="button" className={screen === 'decks' ? 'nav is-active' : 'nav'} onClick={() => go('/decks')}>
            牌组
          </button>
          <button
            type="button"
            className="nav nav-theme"
            onClick={() => {
              const next: PaperTheme = theme === 'night' ? 'day' : 'night'
              setTheme(saveTheme(browserPrefStore(), next))
            }}
          >
            {themeLabel(theme)}
          </button>
        </nav>
      </header>
      {library.ready && !library.persistent && (
        <p className="memory-note">这次没能写进浏览器存储。刷新之后，新做的卡片会消失。</p>
      )}
      <main id="content" tabIndex={-1}>
        {screen === 'read' && <Reader go={go} onHelp={() => setHelpOpen(true)} />}
        {screen === 'review' && <Review go={go} />}
        {screen === 'decks' && <Decks go={go} />}
      </main>
      {helpOpen && <Shortcuts onClose={() => setHelpOpen(false)} />}
    </div>
  )
}

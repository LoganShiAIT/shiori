import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { browserPrefStore } from './lib/reviewPrefs.ts'
import { applyTheme, loadTheme } from './lib/theme.ts'
import { LibraryProvider } from './state/library.tsx'
import './index.css'

applyTheme(loadTheme(browserPrefStore()), document.documentElement)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LibraryProvider>
      <App />
    </LibraryProvider>
  </StrictMode>,
)

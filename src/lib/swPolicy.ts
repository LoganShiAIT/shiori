export const CACHE_PREFIX = 'shiori-shell-'
export const CACHE_NAME = `${CACHE_PREFIX}v1`

const STATIC_EXT = /\.(?:js|css|html|svg|png|webmanifest|wasm|woff2?)$/

/** Same-origin shell, dictionary, and wasm may be cached. Everything else goes to the network. */
export function isCacheableRequest(url: URL, method: string, pageOrigin: string): boolean {
  if (method.toUpperCase() !== 'GET') return false
  if (url.origin !== pageOrigin) return false
  const path = url.pathname
  if (path.startsWith('/kuromoji-dict/') || path.startsWith('/dict/')) return true
  if (path.includes('sql-wasm') || path.endsWith('.wasm')) return true
  if (path === '/' || path === '/index.html') return true
  if (path.startsWith('/assets/')) return true
  if (STATIC_EXT.test(path)) return true
  return false
}

/** Older shell caches go away when a new version activates. */
export function cachesToDelete(keys: readonly string[], current = CACHE_NAME, prefix = CACHE_PREFIX): string[] {
  return keys.filter((key) => key.startsWith(prefix) && key !== current)
}

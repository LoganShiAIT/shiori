import { CACHE_NAME, CACHE_PREFIX, isCacheableRequest } from './lib/swPolicy.ts'

type WaitEvent = {
  waitUntil: (task: Promise<unknown>) => void
}

type FetchEvent = WaitEvent & {
  request: Request
  respondWith: (response: Promise<Response>) => void
}

const worker = self as unknown as {
  skipWaiting: () => Promise<void>
  clients: { claim: () => Promise<void> }
  addEventListener: (type: string, listener: (event: WaitEvent & Partial<FetchEvent>) => void) => void
}

async function cacheFirst(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())
  return response
}

worker.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(['/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png', '/icon-512.png']),
      )
      .then(() => worker.skipWaiting()),
  )
})

worker.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => worker.clients.claim()),
  )
})

worker.addEventListener('fetch', (event) => {
  const request = event.request
  if (!request || !event.respondWith) return
  const url = new URL(request.url)
  if (!isCacheableRequest(url, request.method, self.location.origin)) return
  event.respondWith(cacheFirst(request))
})

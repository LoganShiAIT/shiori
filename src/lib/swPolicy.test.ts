import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CACHE_NAME, cachesToDelete, isCacheableRequest } from './swPolicy.ts'

const origin = 'http://127.0.0.1:43123'

function url(path: string, base = origin): URL {
  return new URL(path, base)
}

describe('service worker cache policy', () => {
  it('caches the shell, the dictionary, and wasm from this origin', () => {
    expect(isCacheableRequest(url('/'), 'GET', origin)).toBe(true)
    expect(isCacheableRequest(url('/index.html'), 'GET', origin)).toBe(true)
    expect(isCacheableRequest(url('/assets/index-abc.js'), 'GET', origin)).toBe(true)
    expect(isCacheableRequest(url('/assets/index-abc.css'), 'GET', origin)).toBe(true)
    expect(isCacheableRequest(url('/kuromoji-dict/base.dat.gz'), 'GET', origin)).toBe(true)
    expect(isCacheableRequest(url('/dict/base.dat.gz'), 'GET', origin)).toBe(true)
    expect(isCacheableRequest(url('/assets/sql-wasm-browser-abc.wasm'), 'GET', origin)).toBe(true)
    expect(isCacheableRequest(url('/manifest.webmanifest'), 'GET', origin)).toBe(true)
  })

  it('never caches a cross-origin call or a POST', () => {
    const remote = url('https://api.openai.com/v1/chat/completions')
    expect(isCacheableRequest(remote, 'GET', origin)).toBe(false)
    expect(isCacheableRequest(remote, 'POST', origin)).toBe(false)
    expect(isCacheableRequest(url('/chat/completions'), 'POST', origin)).toBe(false)
    expect(isCacheableRequest(url('/assets/index-abc.js'), 'POST', origin)).toBe(false)
  })

  it('drops older shell caches when a new one activates', () => {
    expect(cachesToDelete(['shiori-shell-v1', 'shiori-shell-v0', 'other'], CACHE_NAME)).toEqual(['shiori-shell-v0'])
  })
})

describe('web app manifest', () => {
  const manifest = JSON.parse(readFileSync(new URL('../../public/manifest.webmanifest', import.meta.url), 'utf8')) as {
    name: string
    short_name: string
    display: string
    background_color: string
    theme_color: string
    start_url: string
    icons: { src: string; sizes: string }[]
  }
  const svg = readFileSync(new URL('../../public/favicon.svg', import.meta.url), 'utf8')

  it('names the installed app 栞 and keeps the paper color', () => {
    expect(manifest.name).toBe('栞 · Shiori')
    expect(manifest.short_name).toBe('栞')
    expect(manifest.short_name.codePointAt(0)).toBe(0x681e)
    expect(manifest.display).toBe('standalone')
    expect(manifest.background_color).toBe('#FCFCF3')
    expect(manifest.theme_color).toBe('#FCFCF3')
    expect(manifest.start_url).toBe('/')
    expect(svg).toContain('栞')
    expect(svg.codePointAt(svg.indexOf('栞'))).toBe(0x681e)
  })

  it('points at the 192 and 512 paper icons', () => {
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(['192x192', '512x512'])
    for (const icon of manifest.icons) {
      const bytes = readFileSync(new URL(`../../public${icon.src}`, import.meta.url))
      expect(bytes.readUInt32BE(16)).toBe(Number(icon.sizes.split('x')[0]))
      expect(bytes.readUInt32BE(20)).toBe(Number(icon.sizes.split('x')[1]))
    }
  })
})

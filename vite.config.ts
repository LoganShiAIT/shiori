import { copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import type { Connect, Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const dictSource = path.resolve('node_modules/kuromoji/dict')
const dictPrefix = '/kuromoji-dict/'

function serveDict(req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction): void {
  const url = req.url?.split('?')[0] ?? ''
  if (!url.startsWith(dictPrefix)) {
    next()
    return
  }
  const name = path.basename(url)
  const file = path.join(dictSource, name)
  if (!existsSync(file) || !statSync(file).isFile()) {
    next()
    return
  }
  const stat = statSync(file)
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/octet-stream')
  res.setHeader('Content-Length', stat.size)
  res.setHeader('Cache-Control', 'public, max-age=31536000')
  createReadStream(file).pipe(res)
}

function kuromojiDict(): Plugin {
  return {
    name: 'kuromoji-dict',
    configureServer(server) {
      server.middlewares.use(serveDict)
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveDict)
    },
    closeBundle() {
      const out = path.resolve('dist/kuromoji-dict')
      mkdirSync(out, { recursive: true })
      for (const name of readdirSync(dictSource)) {
        const from = path.join(dictSource, name)
        if (!statSync(from).isFile()) continue
        copyFileSync(from, path.join(out, name))
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), kuromojiDict()],
  build: {
    rollupOptions: {
      input: {
        app: path.resolve('index.html'),
        sw: path.resolve('src/sw.ts'),
      },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 43123,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 43123,
    strictPort: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    server: {
      deps: {
        external: [/sql\.js/],
      },
    },
  },
})

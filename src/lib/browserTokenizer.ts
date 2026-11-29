import kuromoji from 'kuromoji/build/kuromoji.js'
import type { RawToken } from './tokens.ts'

export type TokenizerLike = {
  tokenize(text: string): RawToken[]
}

let pending: Promise<TokenizerLike> | null = null

export function loadBrowserTokenizer(): Promise<TokenizerLike> {
  if (!pending) {
    const dicPath = `${import.meta.env.BASE_URL}kuromoji-dict`
    pending = new Promise((resolve, reject) => {
      kuromoji.builder({ dicPath }).build((err, tokenizer) => {
        if (err || !tokenizer) {
          pending = null
          reject(err instanceof Error ? err : new Error('词典没有载入'))
          return
        }
        resolve(tokenizer)
      })
    })
  }
  return pending
}

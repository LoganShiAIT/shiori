import { useEffect, useState } from 'react'
import { loadBrowserTokenizer, type TokenizerLike } from '../lib/browserTokenizer.ts'

export function useTokenizer(): { tokenizer: TokenizerLike | null; error: string | null } {
  const [tokenizer, setTokenizer] = useState<TokenizerLike | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancel = false
    loadBrowserTokenizer()
      .then((value) => {
        if (!cancel) setTokenizer(value)
      })
      .catch(() => {
        if (!cancel) setError('词典没有载入。刷新一次，通常就能好。')
      })
    return () => {
      cancel = true
    }
  }, [])

  return { tokenizer, error }
}

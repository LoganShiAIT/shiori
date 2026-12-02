import type { AnalyzedToken } from './tokens.ts'

export type Morphology = {
  /** Dictionary form, only when the surface is inflected. */
  lemma: string | null
  lemmaReading: string | null
  /** Plain Chinese, e.g. 五段动词 · 过去/完了 */
  conjugation: string | null
  /** One line for a colloquial pattern that includes this token. */
  usage: string | null
}

const CONTINUED = new Set([
  'いる',
  'てる',
  'ちゃう',
  'じゃう',
  'おく',
  'みる',
  '見る',
  'しまう',
  'くる',
  '来る',
  'られる',
  'れる',
  'ない',
])

function nextReal(tokens: AnalyzedToken[], index: number): number {
  for (let i = index + 1; i < tokens.length; i += 1) {
    if (tokens[i] && tokens[i]?.pos !== '記号') return i
  }
  return -1
}

function at(tokens: AnalyzedToken[], index: number): AnalyzedToken | undefined {
  return index >= 0 ? tokens[index] : undefined
}

function typeLabel(token: AnalyzedToken): string | null {
  const kind = token.conjugatedType
  if (kind.startsWith('五段')) return '五段动词'
  if (kind.startsWith('一段')) return '一段动词'
  if (kind.startsWith('カ変')) return 'カ变动词'
  if (kind.startsWith('サ変')) return 'サ变动词'
  if (kind.startsWith('形容詞')) return 'い形容词'
  if (kind.startsWith('特殊・タ')) return '助动词'
  if (kind.startsWith('特殊・ナイ')) return '否定'
  if (kind.startsWith('特殊・タイ')) return '愿望'
  if (kind.startsWith('特殊・マス')) return '礼貌'
  if (kind.startsWith('特殊・ダ') || kind.startsWith('特殊・デス') || kind.startsWith('特殊・ジャ')) return '判断'
  if (token.pos === '動詞') return '动词'
  if (token.pos === '形容詞') return 'い形容词'
  if (token.pos === '助動詞') return '助动词'
  return null
}

function isTe(token: AnalyzedToken | undefined): boolean {
  return token?.surface === 'て' || token?.surface === 'で'
}

function isChau(token: AnalyzedToken | undefined): boolean {
  return token?.lemma === 'ちゃう' || token?.surface === 'ちゃう' || token?.surface === 'じゃう'
}

function isTeru(token: AnalyzedToken | undefined): boolean {
  return token?.lemma === 'てる' || token?.surface === 'てる'
}

function isToku(token: AnalyzedToken): boolean {
  if (token.lemma === '解く' || token.lemma === '届く' || token.surface === '解く' || token.surface === '届く') return false
  if (token.surface === 'とく' || token.surface === 'どく' || token.surface === 'といて' || token.surface === 'どいて') return true
  if (token.surface === 'といた' || token.surface === 'どいた') return true
  return /[っんい][とど]く$/.test(token.surface) && token.pos === '動詞'
}

function isNakya(token: AnalyzedToken): boolean {
  return (
    token.surface === 'なきゃ' ||
    token.surface === 'なくちゃ' ||
    token.surface.endsWith('なきゃ') ||
    token.surface.endsWith('なくちゃ')
  )
}

function isKamo(token: AnalyzedToken, next: AnalyzedToken | undefined): boolean {
  if (token.surface === 'しかも') return false
  if (token.surface === 'かも' || token.surface === 'かもしれない' || token.surface.endsWith('かも')) return true
  return token.surface === 'か' && next?.surface === 'も'
}

function isSugiru(token: AnalyzedToken): boolean {
  if (token.lemma === 'すぎる' || token.lemma === '過ぎる') return true
  return token.surface === 'すぎ' || token.surface === 'すぎる' || token.surface.endsWith('すぎ') || token.surface.endsWith('すぎる')
}

/** The short Chinese name of this token's conjugation, ignoring dictionary form. */
export function conjugationLabel(token: AnalyzedToken, following: AnalyzedToken[]): string | null {
  const type = typeLabel(token)
  if (!type) return null
  const form = token.conjugatedForm
  const n1 = following[0]
  if (!form || form === '*' || form === '基本形') {
    if (token.pos !== '助動詞') return null
    if (token.lemma === 'た') return `${type} · 过去/完了`
    if (token.lemma === 'ない') return `${type} · 否定`
    if (token.lemma === 'たい') return `${type} · 愿望`
    if (token.lemma === 'ます') return `${type} · 礼貌`
    if (token.lemma === 'だ' || token.lemma === 'です') return `${type} · 判断`
    if (token.lemma === 'られる' || token.lemma === 'れる') return `${type} · 可能/被动`
    return null
  }

  let phrase: string | null = null
  if (token.pos === '形容詞' || type === 'い形容词') {
    if (form.includes('連用')) phrase = '连用形'
    else if (form.includes('仮定')) phrase = '假定形'
    else if (form.includes('体言') || form.includes('連体')) phrase = '连体形'
  } else if (n1?.lemma === 'た' && n1.pos === '助動詞') {
    phrase = '过去/完了'
  } else if (form === '未然形' || form.includes('未然')) {
    const window = following.slice(0, 4)
    const possible = window.some((item) => item.lemma === 'られる' || item.lemma === 'れる' || item.surface.startsWith('られ'))
    const negative = window.some((item) => item.lemma === 'ない' || item.surface.startsWith('な'))
    if (possible && negative) phrase = '否定/可能'
    else if (possible) phrase = '可能'
    else if (negative) phrase = '否定'
    else if (window.some((item) => item.surface === 'う' || item.surface === 'よう')) phrase = '意志'
    else phrase = '未然形'
  } else if (form === '連用タ接続' || form === '連用テ接続' || form === '連用デ接続' || form.includes('連用')) {
    if (isTe(n1) || isChau(n1) || isTeru(n1)) phrase = 'て形'
    else phrase = '连用形'
  } else if (form.includes('仮定')) {
    phrase = '假定形'
  } else if (form.includes('命令')) {
    phrase = '命令形'
  } else if (form.includes('体言') || form.includes('連体')) {
    phrase = '连体形'
  } else if (form.includes('未然ウ')) {
    phrase = '意志'
  }

  if (!phrase) return null
  return `${type} · ${phrase}`
}

type UsageHit = { start: number; end: number; rank: number; note: string }

function push(hits: UsageHit[], start: number, end: number, rank: number, note: string) {
  if (start < 0 || end < start) return
  hits.push({ start, end, rank, note })
}

/** One colloquial note if this token sits inside the pattern. */
export function usageNote(tokens: AnalyzedToken[], index: number): string | null {
  const hits: UsageHit[] = []
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    if (!token || token.pos === '記号') continue
    const i1 = nextReal(tokens, i)
    const i2 = i1 >= 0 ? nextReal(tokens, i1) : -1
    const n1 = at(tokens, i1)
    const n2 = at(tokens, i2)
    const prev = at(tokens, i - 1)

    if (isTe(n1) && (n2?.lemma === 'しまう' || n2?.surface === 'しまう')) {
      push(hits, i, i2, 10, '「てしまう」是事情做完了，或带着一点可惜、忍不住。')
    }
    if (isChau(token) && (prev?.pos === '動詞' || prev?.pos === '形容詞' || prev?.conjugatedForm.includes('連用'))) {
      const start = prev && prev.pos !== '記号' ? i - 1 : i
      push(hits, start, i, 12, '「ちゃう」是「てしまう」的口语。做成了，或有点忍不住、有点可惜。')
    }
    if (isTe(n1) && (n2?.lemma === 'いる' || n2?.surface === 'いる')) {
      push(hits, i, i2, 20, '「ている」表示正在做，或做完以后状态还留着。')
    }
    if (isTeru(token) && (prev?.pos === '動詞' || prev?.conjugatedForm.includes('連用'))) {
      const start = prev && prev.pos !== '記号' ? i - 1 : i
      push(hits, start, i, 20, '「てる」是「ている」的口语。正在做，或状态还在。')
    }
    if (isTe(n1) && n2?.lemma === 'おく') {
      push(hits, i, i2, 22, '「ておく」是先做好，或让这个状态保持下去。')
    }
    if (isToku(token) && (prev?.pos === '動詞' || prev?.conjugatedForm.includes('連用') || token.surface !== token.lemma)) {
      const start = prev && (prev.pos === '動詞' || prev.conjugatedForm.includes('連用')) ? i - 1 : i
      push(hits, start, i, 23, '「とく」是「ておく」的口语。预先做好，或先这样放着。')
    }
    if (isNakya(token)) {
      const start = prev && (prev.pos === '動詞' || prev.pos === '形容詞' || prev.pos === '助動詞') ? i - 1 : i
      push(hits, start, i, 18, '「なきゃ」是必须、得这样做。「なくちゃ」也是这一句。')
    }
    if (isKamo(token, n1)) {
      const end = token.surface === 'か' && n1 ? i1 : i
      push(hits, i, end, 28, '「かも」是说不定、也许。「かもしれない」把这层猜测说全。')
    }
    if ((token.surface === 'みたい' || token.lemma === 'みたい') && prev?.surface !== 'て' && token.posDetail !== 'てみたい') {
      const start = prev && prev.pos === '名詞' ? i - 1 : i
      push(hits, start, i, 31, '「みたい」是好像，像那样。')
    }
    if (token.surface === 'らしい' || token.lemma === 'らしい') {
      const start = prev && prev.pos !== '記号' && prev.pos !== '助詞' ? i - 1 : i
      push(hits, start, i, 32, '「らしい」是听说如此，或很有那种气质。')
    }
    if (token.surface === 'はず' || token.lemma === 'はず') {
      push(hits, prev && prev.pos !== '記号' ? i - 1 : i, i, 32, '「はず」是按理说应该如此。')
    }
    if (token.surface === 'わけ' || token.lemma === 'わけ') {
      const negative = n1?.lemma === 'ない' || n1?.surface === 'じゃ' || n1?.surface === 'では'
      push(
        hits,
        prev && prev.pos !== '記号' ? i - 1 : i,
        negative && n1 ? i1 : i,
        32,
        negative ? '「わけ」这里是否定：并不是这样，或并没有这回事。' : '「わけ」点出原因，或事情就是这个道理。',
      )
    }
    if (token.surface === 'ばかり' || token.surface === 'ばっか' || token.surface === 'ばっかり' || token.lemma === 'ばかり') {
      push(hits, prev && prev.pos !== '記号' ? i - 1 : i, i, 34, '「ばかり」是净是、光顾着，或刚刚才。「ばっか」是它的口语。')
    }
    if (isSugiru(token)) {
      const start = prev && (prev.pos === '動詞' || prev.pos === '形容詞' || prev.pos === '形容動詞' || prev.pos === '名詞') ? i - 1 : i
      push(hits, start, i, 24, '「すぎる」是过于、太……。')
    }
    if (token.surface === 'ながら') {
      const concessive = prev && (prev.pos === '名詞' || prev.pos === '形容詞' || prev.pos === '形容動詞')
      push(
        hits,
        prev ? i - 1 : i,
        i,
        36,
        concessive ? '「ながら」这里是虽然如此，话里带着一点转折。' : '「ながら」是一边做这件事，一边做下一件。',
      )
    }
    if (isTe(n1) && (n2?.lemma === 'くれる' || n2?.surface === 'くれる')) {
      push(hits, i, i2, 21, '「てくれる」是别人为我做了这件事。')
    }
    if (isTe(n1) && (n2?.lemma === 'あげる' || n2?.surface === 'あげる')) {
      push(hits, i, i2, 21, '「てあげる」是我为对方做这件事。')
    }
    if (isTe(n1) && (n2?.lemma === 'もらう' || n2?.surface === 'もらう')) {
      push(hits, i, i2, 21, '「てもらう」是请别人为我做，或承了别人的情。')
    }
    if (isTe(n1) && (n2?.lemma === 'くる' || n2?.lemma === '来る' || n2?.surface === 'くる')) {
      push(hits, i, i2, 21, '「てくる」是动作朝这边来，或这个变化正在发生。')
    }
    if (isTe(n1) && (n2?.lemma === 'いく' || n2?.lemma === '行く' || n2?.surface === 'いく')) {
      push(hits, i, i2, 21, '「ていく」是离开这边去做，或这个变化会继续下去。')
    }
    if (isTe(n1) && (n2?.lemma === 'みる' || n2?.lemma === '見る')) {
      push(hits, i, i2, 22, '「てみる」是试着做一次。')
    }
    if (token.lemma === 'ない' && n1?.surface === 'で') {
      const start = prev && (prev.pos === '動詞' || prev.pos === '形容詞' || prev.pos === '助動詞') ? i - 1 : i
      push(hits, start, i1, 14, '「ないで」是先别这样做，或没做这件事就接下去。')
    }
    if (token.surface === 'ん' && n1?.lemma === 'だ' && (n2?.surface === 'けど' || n2?.surface === 'けれど' || n2?.surface === 'けれども')) {
      push(hits, i, i2, 16, '「んだけど」把说明说软，后面常是转折，或话还没说完。')
    } else if (token.surface === 'ん' && n1?.lemma === 'だ') {
      const start = prev && prev.pos !== '助詞' && prev.pos !== '記号' ? i - 1 : i
      push(hits, start, i1, 40, '「んだ」是「のだ」，轻轻解释原因或眼前的情况。')
    }
    if (token.lemma === 'まま' || token.surface === 'まま') {
      const start = prev && prev.pos !== '記号' && prev.pos !== '助詞' ? i - 1 : i
      push(hits, start, i, 30, '「まま」是就保持现在这样，不去改它。')
    }
    if (token.lemma === 'っぽい' || token.surface === 'っぽい') {
      const start = prev && prev.pos !== '記号' ? i - 1 : i
      push(hits, start, i, 30, '「っぽい」是主观地说，有那么一点那种感觉。')
    }
    if (token.lemma === 'つもり' || token.surface === 'つもり') {
      const start = prev && prev.pos !== '記号' && prev.pos !== '助詞' ? i - 1 : i
      push(hits, start, i, 30, '「つもり」是心里的打算。')
    }
    if (token.surface === 'よ' && n1?.surface === 'ね') {
      push(hits, i, i1, 70, '「よね」既是告诉对方，也想让对方点头。')
    } else if (token.posDetail === '終助詞' && token.surface === 'よ') {
      push(hits, i, i, 80, '「よ」是告诉对方一件他可能还不知道的事。')
    }
    if (token.posDetail === '終助詞' && token.surface === 'ね' && prev?.surface !== 'よ') {
      push(hits, i, i, 80, '「ね」是说给对方听，希望他点头。')
    }
    if (token.surface === 'か' && n1?.surface === 'な') {
      push(hits, i, i1, 70, '「かな」是自己也拿不准，轻轻地问。')
    }
    if (token.surface === 'もん' || (token.surface === 'もの' && token.posDetail === '終助詞')) {
      push(hits, i, i, 75, '「もん」带一点辩解或撒娇。')
    }
    if (token.posDetail === '終助詞' && token.surface === 'さ') {
      push(hits, i, i, 85, '「さ」把话说得轻，像是理所当然。')
    }
    if (token.posDetail === '終助詞' && token.surface === 'わ') {
      push(hits, i, i, 85, '「わ」是轻轻把自己的判断说出来。')
    }
  }

  const hit = hits
    .filter((item) => item.start <= index && index <= item.end)
    .sort((a, b) => a.rank - b.rank)[0]
  return hit?.note ?? null
}

function grammarPos(token: AnalyzedToken): boolean {
  return token.pos === '動詞' || token.pos === '形容詞' || token.pos === '助動詞' || token.pos === '形容動詞'
}

/** One quiet line for the review back, from the same rules as the reader gloss. */
export function reviewBackUsage(tokens: readonly AnalyzedToken[], lemma: string, surface = ''): string | null {
  const key = lemma.normalize('NFC').trim()
  const face = surface.normalize('NFC').trim()
  if (!key || tokens.length === 0) return null
  const index = tokens.findIndex((token) => {
    if (token.pos === '記号') return false
    return token.lemma === key || token.surface === key || (face !== '' && (token.lemma === face || token.surface === face))
  })
  if (index < 0) return null
  const morph = morphologyFor([...tokens], index)
  if (morph.lemma && morph.conjugation && morph.usage) return `${morph.lemma} · ${morph.conjugation}。${morph.usage}`
  if (morph.usage) return morph.usage
  if (morph.lemma && morph.conjugation) return `${morph.lemma} · ${morph.conjugation}`
  return morph.conjugation
}

export function morphologyFor(tokens: AnalyzedToken[], index: number, dictReading = ''): Morphology {
  const token = tokens[index]
  if (!token) return { lemma: null, lemmaReading: null, conjugation: null, usage: null }
  const following: AnalyzedToken[] = []
  let cursor = index
  while (following.length < 4) {
    cursor = nextReal(tokens, cursor)
    const item = at(tokens, cursor)
    if (!item) break
    following.push(item)
  }
  const conjugation = grammarPos(token) ? conjugationLabel(token, following) : null
  const showLemma = grammarPos(token) && token.surface !== token.lemma && token.lemma !== '*'
  const reading = dictReading && dictReading !== token.lemma ? dictReading : ''
  return {
    lemma: showLemma ? token.lemma : null,
    lemmaReading: showLemma ? reading || null : null,
    conjugation,
    usage: usageNote(tokens, index),
  }
}

function continuesInflection(next: AnalyzedToken): boolean {
  if (next.pos === '記号' || next.posDetail === '終助詞') return false
  if (next.pos === '助動詞') return true
  if (CONTINUED.has(next.lemma) || CONTINUED.has(next.surface)) return true
  return next.surface === 'て' || next.surface === 'で'
}

/** The inflected chunk as written, e.g. 戻っ + た → 戻った. */
export function inflectedWriting(tokens: AnalyzedToken[], index: number): string | null {
  const token = tokens[index]
  if (!token || token.surface === token.lemma) return null
  const parts = [token.surface]
  for (let i = index + 1; i < tokens.length && parts.length < 5; i += 1) {
    const next = tokens[i]
    if (!next || next.pos === '記号') continue
    if (!continuesInflection(next)) break
    parts.push(next.surface)
  }
  const text = parts.join('')
  return text === token.lemma ? null : text
}

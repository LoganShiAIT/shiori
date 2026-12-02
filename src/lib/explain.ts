import { lookupToken } from './dictionary.ts'
import { posLabel, type AnalyzedToken } from './tokens.ts'
import { preferredGloss, type UserDictEntry } from './userDict.ts'

const FORM_CN: Record<string, string> = {
  未然形: '未然形，后面常接否定、可能或使役',
  連用形: '连用形，用来停顿，或接「ます」「たい」「て」',
  連用タ接続: '连用形的音便，后面多接「た」或「て」',
  連用テ接続: '连用テ形',
  仮定形: '假定形',
  命令形: '命令形',
  未然ウ接続: '未然形，专门用来接「う」',
  体言接続: '连体形，用来修饰后面的名词',
  ガル接続: '词干形式，后面接「さ」或「がる」',
}

function contextualFallback(
  token: AnalyzedToken,
  prev: AnalyzedToken | undefined,
  next: AnalyzedToken[],
  reading: string,
  pos: string,
): string {
  const heard = reading ? `读作「${reading}」` : '读音暂时对不上'
  const bits = [`这句里「${token.surface}」${heard}，是${pos}。`]
  if (token.surface !== token.lemma) bits.push(`词典形是「${token.lemma}」。`)
  if (prev) bits.push(`它接在「${prev.surface}」后面。`)
  const follow = next[0]
  if (follow) bits.push(`后面接着「${follow.surface}」。`)
  bits.push('先按读音、词性和它在这句里的位置来记。')
  return bits.join('')
}

export function glossLine(token: AnalyzedToken, entryMeanings?: string[]): string {
  if (entryMeanings && entryMeanings.length > 0) return entryMeanings.join('；')
  const pos = posLabel(token.pos, token.posDetail)
  return token.reading ? `${pos}，读作${token.reading}` : pos
}

function contentBefore(tokens: AnalyzedToken[], index: number): AnalyzedToken | undefined {
  for (let i = index - 1; i >= 0; i -= 1) {
    const token = tokens[i]
    if (token && token.pos !== '記号') return token
  }
  return undefined
}

function following(tokens: AnalyzedToken[], index: number): AnalyzedToken[] {
  return tokens.slice(index + 1).filter((token) => token.pos !== '記号')
}

function grammarLine(token: AnalyzedToken, next: AnalyzedToken[], prev?: AnalyzedToken): string | null {
  const n1 = next[0]
  const n2 = next[1]
  const ahead = next.slice(0, 4).map((item) => item.surface).join('')

  if (token.lemma === 'いる' && token.surface === 'い' && n1?.surface === 'よ') {
    return '口语里常把意志形「いよう」说成「いよ」，像是在邀请：就留在这里吧。'
  }
  if (token.posDetail === 'てみたい' || (token.surface === 'みたい' && token.lemma === 'みる')) {
    return '这里的「みたい」不是「好像」。前面有「て」，它是「てみる」再加愿望「たい」：想试着做这件事。'
  }
  if (token.lemma === 'ちゃう' || token.surface === 'じゃう') {
    return '「ちゃう」是「てしまう」的口语：做成了，或带着一点忍不住、有点可惜。'
  }
  if (token.surface === 'いい' && n1?.surface === 'と' && n2?.surface === 'も') {
    return '「いいとも」是很痛快的答应：当然可以。'
  }
  if (token.lemma === 'っぽい' || token.surface === 'っぽい') {
    return '接在名词后面，表示带有那种感觉，判断里有主观的成分。'
  }
  if ((token.lemma === 'られる' || token.surface.startsWith('られ')) && token.pos !== '名詞') {
    const negative = next.some((item) => item.lemma === 'ない' || item.surface.startsWith('な'))
    return negative
      ? '「られる」接在一段动词的未然形后面。这里再接否定，所以是做不到。'
      : '「られる」接在未然形后面，可以是可能、被动，或对对方的尊敬。'
  }

  if (token.pos === '助詞') {
    if (token.posDetail === '終助詞') return '它放在句末，负责语气。'
    if (prev) return `这里接在「${prev.surface}」后面。`
    return null
  }

  if (token.pos === '助動詞') {
    if (token.lemma === 'た') return '「た」表示过去，或事情已经完成。'
    if (token.lemma === 'たい') return '「たい」表示说话人想做前面那个动作。'
    if (token.lemma === 'ない') return '「ない」否定前面的动词或形容词。'
    if (token.lemma === 'だ' || token.lemma === 'です') return token.lemma === 'です' ? '礼貌的判断，相当于「是」。' : '口语的判断，相当于「是」。'
    if (token.surface === 'う' || token.surface === 'よう') return '接在未然形后面，表示意志，或邀请对方一起。'
    if (token.lemma === 'ます') return '礼貌助动词。'
    if (prev) return `它接在「${prev.surface}」后面，补足时态或语气。`
    return null
  }

  if (token.pos === '動詞' || token.pos === '形容詞') {
    const bits: string[] = []
    const form = FORM_CN[token.conjugatedForm]
    if (form && token.conjugatedForm !== '基本形') bits.push(form)
    if (n1 && (n1.lemma === 'ない' || n1.surface === 'ぬ' || n1.surface === 'ん') && n1.pos === '助動詞') {
      bits.push(`后面的「${n1.surface}」把它变成否定`)
    }
    if (next.some((item) => item.lemma === 'た' && item.pos === '助動詞') && !next.some((item) => item.lemma === 'たい')) {
      bits.push('「た」表示过去或已经完成')
    }
    if (next.some((item) => item.lemma === 'たい')) bits.push('「たい」表示想这样做')
    if (n1?.surface === 'て' && (n2?.lemma === 'いる' || ahead.startsWith('ている'))) {
      bits.push('「ている」表示正在做，或做完之后的状态还在')
    }
    if (n1?.surface === 'て' && n2?.lemma === 'みる') bits.push('「てみる」是试着做一次')
    if (n1?.surface === 'て' && n2?.lemma === 'おく') bits.push('「ておく」是先做好，让它保持下去')
    if ((n1?.surface === 'て' || n1?.surface === 'で') && (n2?.lemma === 'くる' || n2?.lemma === '来る')) {
      bits.push('「てくる」表示动作朝向这边，或做了之后再回来')
    }
    if (token.conjugatedForm === '未然ウ接続' && (n1?.surface === 'う' || n1?.surface === 'よう')) {
      bits.push('后面的「う」构成意志：自己打算这么做，或邀对方一起')
    }
    if (n1?.surface === 'と' && n1.pos === '助詞' && n1.posDetail !== '格助詞') {
      bits.push('这里的「と」多半是条件：一这样，就会……')
    }
    if (n1?.surface === 'て' && n2?.surface === 'も') bits.push('「ても」是即便如此')
    if (n1?.lemma === 'ます' || n1?.surface.startsWith('ませ')) bits.push('「ます」把语气变得礼貌')
    if (prev?.surface === 'て' && (token.lemma === 'いる' || token.lemma === 'みる' || token.lemma === 'おく' || token.lemma === 'くる')) {
      bits.push(`它接在「て」后面，不单独当普通动词用`)
    }
    if (bits.length === 0) return null
    return `${bits.join('。')}。`
  }

  if (token.pos === '名詞' && token.posDetail === 'サ変接続' && (n1?.lemma === 'する' || n1?.surface === 'し')) {
    return '这是サ变名词。后面的「する」把它变成动词。'
  }

  return null
}

export function explainLocally(tokens: AnalyzedToken[], index: number, userEntries?: readonly UserDictEntry[]): string {
  const token = tokens[index]
  if (!token) return '这里没有可讲解的词。'
  const entry = lookupToken(token)
  const preferred = preferredGloss(token, entry, userEntries ?? [])
  const next = following(tokens, index)
  const prev = contentBefore(tokens, index)
  const reading = preferred.reading
  const pos = entry?.pos || posLabel(token.pos, token.posDetail)
  const parts: string[] = []

  if (token.surface !== token.lemma) {
    const readingBit = reading ? `（${reading}）` : ''
    parts.push(`「${token.surface}」的词典形是「${token.lemma}」${readingBit}，${pos}。`)
  } else if (reading && reading !== token.lemma) {
    parts.push(`「${token.lemma}」（${reading}），${pos}。`)
  } else {
    parts.push(`「${token.lemma}」，${pos}。`)
  }

  if (preferred.meanings && preferred.meanings.length > 0) parts.push(`${preferred.meanings.join('；')}。`)
  else parts.push(contextualFallback(token, prev, next, reading, pos))

  const grammar = grammarLine(token, next, prev)
  if (grammar) parts.push(grammar.endsWith('。') ? grammar : `${grammar}。`)
  if (entry?.note) parts.push(entry.note.endsWith('。') ? entry.note : `${entry.note}。`)

  return parts.join('')
}

/** The local explanation's gloss line follows the card's current 释义. Grammar notes stay. */
export function explanationWithMeaning(explanation: string, meaning: string): string {
  const gloss = meaning.trim().replace(/。+$/u, '')
  if (!gloss || !explanation) return explanation
  const parts = explanation.split(/(?<=。)/).filter((part) => part.length > 0)
  if (parts.length < 2 || !parts[0]?.startsWith('「')) return explanation
  const current = parts[1]?.replace(/。/g, '').trim() ?? ''
  if (!current || current === gloss || [...current].length > 24) return explanation
  parts[1] = `${gloss}。`
  return parts.join('')
}

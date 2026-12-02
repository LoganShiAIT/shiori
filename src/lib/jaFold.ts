import { toHiragana } from 'wanakana'

const LONG_MARK = /[ーｰ〜～~]/g

const HALF_KATA: Record<string, string> = {
  '｡': '。',
  '｢': '「',
  '｣': '」',
  '､': '、',
  '･': '・',
  'ｦ': 'ヲ',
  'ｧ': 'ァ',
  'ｨ': 'ィ',
  'ｩ': 'ゥ',
  'ｪ': 'ェ',
  'ｫ': 'ォ',
  'ｬ': 'ャ',
  'ｭ': 'ュ',
  'ｮ': 'ョ',
  'ｯ': 'ッ',
  'ｰ': 'ー',
  'ｱ': 'ア',
  'ｲ': 'イ',
  'ｳ': 'ウ',
  'ｴ': 'エ',
  'ｵ': 'オ',
  'ｶ': 'カ',
  'ｷ': 'キ',
  'ｸ': 'ク',
  'ｹ': 'ケ',
  'ｺ': 'コ',
  'ｻ': 'サ',
  'ｼ': 'シ',
  'ｽ': 'ス',
  'ｾ': 'セ',
  'ｿ': 'ソ',
  'ﾀ': 'タ',
  'ﾁ': 'チ',
  'ﾂ': 'ツ',
  'ﾃ': 'テ',
  'ﾄ': 'ト',
  'ﾅ': 'ナ',
  'ﾆ': 'ニ',
  'ﾇ': 'ヌ',
  'ﾈ': 'ネ',
  'ﾉ': 'ノ',
  'ﾊ': 'ハ',
  'ﾋ': 'ヒ',
  'ﾌ': 'フ',
  'ﾍ': 'ヘ',
  'ﾎ': 'ホ',
  'ﾏ': 'マ',
  'ﾐ': 'ミ',
  'ﾑ': 'ム',
  'ﾒ': 'メ',
  'ﾓ': 'モ',
  'ﾔ': 'ヤ',
  'ﾕ': 'ユ',
  'ﾖ': 'ヨ',
  'ﾗ': 'ラ',
  'ﾘ': 'リ',
  'ﾙ': 'ル',
  'ﾚ': 'レ',
  'ﾛ': 'ロ',
  'ﾜ': 'ワ',
  'ﾝ': 'ン',
}

const DAKUTEN: Record<string, string> = {
  カ: 'ガ',
  キ: 'ギ',
  ク: 'グ',
  ケ: 'ゲ',
  コ: 'ゴ',
  サ: 'ザ',
  シ: 'ジ',
  ス: 'ズ',
  セ: 'ゼ',
  ソ: 'ゾ',
  タ: 'ダ',
  チ: 'ヂ',
  ツ: 'ヅ',
  テ: 'デ',
  ト: 'ド',
  ハ: 'バ',
  ヒ: 'ビ',
  フ: 'ブ',
  ヘ: 'ベ',
  ホ: 'ボ',
  ウ: 'ヴ',
}

const HANDAKUTEN: Record<string, string> = {
  ハ: 'パ',
  ヒ: 'ピ',
  フ: 'プ',
  ヘ: 'ペ',
  ホ: 'ポ',
}

function widenHalfKana(value: string): string {
  let out = ''
  const chars = [...value]
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] ?? ''
    const wide = HALF_KATA[ch]
    if (!wide) {
      out += ch
      continue
    }
    const mark = chars[i + 1]
    if (mark === 'ﾞ' && DAKUTEN[wide]) {
      out += DAKUTEN[wide]
      i += 1
      continue
    }
    if (mark === 'ﾟ' && HANDAKUTEN[wide]) {
      out += HANDAKUTEN[wide]
      i += 1
      continue
    }
    out += wide
  }
  return out
}

/** Fullwidth letters, digits, spaces, and punctuation, then kana and long-vowel marks. */
export function foldJa(value: string): string {
  let out = ''
  for (const ch of value.normalize('NFC')) {
    const code = ch.codePointAt(0) ?? 0
    if (ch === '　') out += ' '
    else if (code >= 0xff01 && code <= 0xff5e) out += String.fromCodePoint(code - 0xfee0)
    else out += ch
  }
  out = widenHalfKana(out).replace(LONG_MARK, 'ー')
  out = toHiragana(out, { passRomaji: true, convertLongVowelMark: false })
  return out.trim().toLocaleLowerCase()
}

export function jaIncludes(haystack: string, needle: string): boolean {
  const wanted = foldJa(needle)
  if (!wanted) return false
  return foldJa(haystack).includes(wanted)
}

/** Exact match after folding. A blank answer is never right, and a longer word does not pass. */
export function answerMatches(typed: string, expected: readonly string[]): boolean {
  const got = foldJa(typed)
  if (!got) return false
  return expected.some((item) => {
    const want = foldJa(item)
    return want.length > 0 && want === got
  })
}

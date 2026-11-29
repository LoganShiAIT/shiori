type BuildToken = {
  surface_form: string
  basic_form?: string
  reading?: string
  pos: string
  pos_detail_1?: string
  conjugated_type?: string
  conjugated_form?: string
}

type BuiltTokenizer = {
  tokenize(text: string): BuildToken[]
}

declare module 'kuromoji/build/kuromoji.js' {
  const kuromoji: {
    builder(option?: { dicPath?: string }): {
      build(callback: (err: Error | null, tokenizer: BuiltTokenizer) => void): void
    }
  }
  export default kuromoji
}

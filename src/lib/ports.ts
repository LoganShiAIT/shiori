export type ExplainRequest = {
  sentence: string
  surface: string
  lemma: string
  reading: string
  pos: string
  localText: string
}

export type ExplainResult = {
  label: '本地讲解' | '模型讲解'
  text: string
  source: 'local' | 'llm'
}

export interface Explainer {
  readonly source: ExplainResult['source']
  explain(input: ExplainRequest): Promise<ExplainResult>
}

export interface TextSource {
  readText(): Promise<string>
}

export interface OcrSource {
  recognize(image: Blob): Promise<string>
}

const localExplainer: Explainer = {
  source: 'local',
  async explain(input) {
    return { label: '本地讲解', text: input.localText, source: 'local' }
  },
}

function remoteExplainer(apiKey: string, baseUrl: string, model: string): Explainer {
  return {
    source: 'llm',
    async explain(input) {
      try {
        const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.2,
            messages: [
              {
                role: 'system',
                content: '你是日语老师。用中文，不超过三句，解释这个词在句中的意思和语法。不要自称模型。',
              },
              {
                role: 'user',
                content: `句子：${input.sentence}\n词：${input.surface}\n词典形：${input.lemma}\n读音：${input.reading}\n词性：${input.pos}`,
              },
            ],
          }),
        })
        if (!response.ok) throw new Error(String(response.status))
        const data = (await response.json()) as {
          choices?: { message?: { content?: string } }[]
        }
        const text = data.choices?.[0]?.message?.content?.trim()
        if (!text) throw new Error('empty')
        return { label: '模型讲解', text, source: 'llm' }
      } catch {
        return { label: '本地讲解', text: input.localText, source: 'local' }
      }
    },
  }
}

export function createExplainer(env: { apiKey?: string; baseUrl?: string; model?: string } = {}): Explainer {
  const apiKey = env.apiKey ?? import.meta.env.VITE_LLM_API_KEY
  const baseUrl = env.baseUrl ?? import.meta.env.VITE_LLM_BASE_URL
  const model = env.model ?? import.meta.env.VITE_LLM_MODEL ?? 'gpt-4o-mini'
  if (!apiKey || !baseUrl) return localExplainer
  return remoteExplainer(apiKey, baseUrl, model)
}

export function browserClipboard(): TextSource {
  return {
    async readText() {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
        throw new Error('这个浏览器没有把剪贴板交给页面。')
      }
      return navigator.clipboard.readText()
    },
  }
}

export function unimplementedOcr(): OcrSource {
  return {
    async recognize() {
      throw new Error('图片识别还没有接上。这一轮只留了接口。')
    },
  }
}

export type AnkiRow = {
  lemma: string
  reading: string
  meaning: string
  sentence: string
  explanation?: string
  deck: string
}

function cell(value: string): string {
  return value.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>')
}

export function toAnkiTsv(rows: AnkiRow[]): string {
  const header = [
    '#separator:tab',
    '#html:true',
    '#columns:Front\tReading\tMeaning\tSentence\tExplanation\tDeck\tTags',
    '#tags column:7',
    '#deck column:6',
  ].join('\n')
  const body = rows
    .map((row) =>
      [
        cell(row.lemma),
        cell(row.reading),
        cell(row.meaning),
        cell(row.sentence),
        cell(row.explanation ?? ''),
        cell(row.deck),
        'shiori',
      ].join('\t'),
    )
    .join('\n')
  return `${header}\n${body}\n`
}

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/tab-separated-values;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

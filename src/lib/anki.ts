export type AnkiRow = {
  lemma: string
  reading: string
  meaning: string
  sentence: string
  deck: string
}

function cell(value: string): string {
  return value.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>')
}

export function toAnkiTsv(rows: AnkiRow[]): string {
  const header = ['#separator:tab', '#html:true', '#columns:Front\tBack\tDeck\tTags', '#tags column:4', '#deck column:3'].join('\n')
  const body = rows
    .map((row) => {
      const back = [row.reading, row.meaning, row.sentence].filter((part) => part.trim().length > 0)
      return [cell(row.lemma), cell(back.join('<br>')), cell(row.deck), 'shiori'].join('\t')
    })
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

import type { GradeName } from './schedule.ts'

/** Cards marked 重来 or 困难 this round, in the order they were first marked. */
export function noteHardCard(ids: readonly string[], id: string, grade: GradeName): string[] {
  const without = ids.filter((item) => item !== id)
  if (grade !== 'again' && grade !== 'hard') return without
  if (ids.includes(id)) return [...ids]
  return [...ids, id]
}

export function dropHardCard(ids: readonly string[], id: string): string[] {
  return ids.filter((item) => item !== id)
}

export function hardRecapCopy(count: number): { line: string; action: string } | null {
  if (count <= 0) return null
  return {
    line: `本轮有 ${count} 张评了重来或困难`,
    action: `把这 ${count} 张再过一遍`,
  }
}

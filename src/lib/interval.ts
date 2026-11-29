export function formatInterval(from: Date, due: Date): string {
  const ms = due.getTime() - from.getTime()
  if (ms < 45_000) return '1分'
  const minutes = Math.round(ms / 60_000)
  if (minutes < 60) return `${minutes}分`
  const hours = Math.round(minutes / 60)
  if (hours < 20) return `${hours}小时`
  const days = Math.max(1, Math.round(hours / 24))
  if (days < 30) return `${days}天`
  const months = Math.round(days / 30)
  if (months < 18) return `${months}个月`
  return `${Math.max(1, Math.round(days / 365))}年`
}

export function formatDue(dueIso: string, now: Date): string {
  const due = new Date(dueIso)
  if (due.getTime() <= now.getTime()) return '到期'
  return `${formatInterval(now, due)}后`
}

export function deckDueLabel(card: { suspended?: boolean; fsrs: { due: string; reps: number } }, now: Date): string {
  if (card.suspended) return '已搁置'
  if (card.fsrs.reps === 0) return '新卡'
  if (isDue(card.fsrs.due, now)) return '今日到期'
  return `${formatInterval(now, new Date(card.fsrs.due))}后`
}

export function isDue(dueIso: string, now: Date): boolean {
  return new Date(dueIso).getTime() <= now.getTime()
}

export function isSchedulableDue(card: { suspended?: boolean; fsrs: { due: string } }, now: Date): boolean {
  return !card.suspended && isDue(card.fsrs.due, now)
}

export function dueTodayCount(cards: { suspended?: boolean; fsrs: { due: string } }[], now: Date): number {
  return cards.filter((card) => isSchedulableDue(card, now)).length
}

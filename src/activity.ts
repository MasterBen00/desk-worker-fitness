export interface Day { routine: boolean; steps: number }
export type History = Record<string, Day>
const dayFormat = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })

export function localDay(date = new Date()) {
  return dayFormat.format(date)
}

export function shiftDay(day: string, amount: number) {
  const utc = new Date(day + 'T12:00:00Z')
  utc.setUTCDate(utc.getUTCDate() + amount)
  return utc.toISOString().slice(0, 10)
}

export function streak(history: History, day: string) {
  let cursor = history[day]?.routine ? day : shiftDay(day, -1)
  let count = 0
  while (history[cursor]?.routine) {
    count++
    cursor = shiftDay(cursor, -1)
  }
  return count
}

export function growSteps(current: number, amount: number) {
  const sum = current + amount
  return Number.isSafeInteger(amount) && amount > 0 && Number.isSafeInteger(sum) ? sum : null
}

export function countdown(end: number, now: number) {
  const seconds = Math.max(0, Math.ceil((end - now) / 1000))
  return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':')
}

export interface Day { routine: boolean; steps: number }
export type History = Record<string, Day>

// Read the date parts on every call so the key follows the device's current time zone.
export function localDay(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

// Keep only well-formed day entries from stored data so a bad record cannot break the page.
export function cleanHistory(value: unknown): History {
  const clean: History = {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) return clean
  for (const [key, entry] of Object.entries(value)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !entry || typeof entry !== 'object') continue
    const { routine, steps } = entry as Partial<Day>
    clean[key] = { routine: routine === true, steps: Number.isSafeInteger(steps) && steps! > 0 ? steps! : 0 }
  }
  return clean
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
  const hours = Math.floor(seconds / 3600)
  const short = [Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':')
  return hours ? hours + ':' + short : short
}

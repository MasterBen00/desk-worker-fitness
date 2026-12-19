const minute = 60_000
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export const defaultReminders = { interval: 60, workHours: false, start: '09:00', end: '17:00' }
export type ReminderSettings = typeof defaultReminders
type ReminderState = { settings: ReminderSettings; next: number; due: boolean; pausedUntil?: number }

function clockMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function validSettings(value: unknown): value is ReminderSettings {
  if (!value || typeof value !== 'object') return false
  const { interval, workHours, start, end } = value as ReminderSettings
  if (!Number.isInteger(interval) || interval < 1 || interval > 240 || typeof workHours !== 'boolean' ||
      typeof start !== 'string' || typeof end !== 'string' ||
      !timePattern.test(start) || !timePattern.test(end)) return false
  const workMinutes = (clockMinutes(end) - clockMinutes(start) + 1440) % 1440
  return !workHours || interval < workMinutes
}

export function readReminders(value: unknown): ReminderState {
  const saved = value as Partial<ReminderState> | null
  const settings = validSettings(saved?.settings) ? saved.settings : defaultReminders
  const next = typeof saved?.next === 'number' && Number.isSafeInteger(saved.next) && saved.next > 0 ? saved.next : 0
  const pausedUntil = next && saved?.pausedUntil === next ? next : undefined
  return { settings, next, due: next > 0 && !pausedUntil && saved?.due === true, ...(pausedUntil ? { pausedUntil } : {}) }
}

function timeAt(now: number, dayOffset: number, time: string) {
  const date = new Date(now)
  date.setDate(date.getDate() + dayOffset)
  date.setHours(0, clockMinutes(time), 0, 0)
  return date.getTime()
}

function shiftAt(now: number, offset: number, settings: ReminderSettings) {
  const start = timeAt(now, offset, settings.start)
  const end = timeAt(now, offset + (settings.end < settings.start ? 1 : 0), settings.end)
  return { start, end }
}

export function nextBreak(now: number, settings: ReminderSettings, delay = settings.interval): number {
  if (!settings.workHours) return now + delay * minute
  for (const offset of [-1, 0, 1, 2]) {
    const { start, end } = shiftAt(now, offset, settings)
    const next = now >= start ? now + delay * minute : start + settings.interval * minute
    if (next < end) return next
  }
  return timeAt(now, 3, settings.start) + settings.interval * minute
}

export function handleWake(state: ReminderState, now: number): ReminderState {
  if (!state.next || (!state.due && state.next > now)) return state
  const { settings } = state
  const withinWorkHours = !settings.workHours || [-1, 0].some(offset => {
    const { start, end } = shiftAt(now, offset, settings)
    return now >= start && now < end
  })
  if (state.due && withinWorkHours) return state
  return { settings, next: nextBreak(now, settings), due: withinWorkHours }
}

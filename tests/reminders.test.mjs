import { deepEqual, equal } from 'node:assert/strict'
import { test } from 'node:test'
import { defaultReminders, handleWake, nextBreak, readReminders } from '../src/reminders.ts'

const at = (day, hour, minute = 0) => new Date(2026, 5, day, hour, minute).getTime()
const settings = { ...defaultReminders, interval: 30, workHours: true }

test('schedules a break only within local work hours, including overnight hours', () => {
  equal(nextBreak(at(1, 8), settings), at(1, 9, 30))
  equal(nextBreak(at(1, 16, 45), settings), at(2, 9, 30))
  equal(nextBreak(at(1, 23, 45), { ...settings, start: '22:00', end: '06:00' }), at(2, 0, 15))
})

test('persists a single pending prompt after a missed interval or a reload', () => {
  const saved = { settings, next: at(1, 9, 30), due: false }
  const pending = handleWake(readReminders(JSON.parse(JSON.stringify(saved))), at(1, 14))
  deepEqual(pending, { settings, next: at(1, 14, 30), due: true })
  deepEqual(handleWake(readReminders(JSON.parse(JSON.stringify(pending))), at(1, 15)), pending)
  deepEqual(handleWake(pending, at(1, 19)), { settings, next: at(2, 9, 30), due: false })
})

test('leaves a saved snooze deadline in place until it comes due', () => {
  const saved = { settings, next: at(1, 10, 5), due: false }
  deepEqual(handleWake(readReminders(saved), at(1, 10, 1)), saved)
  equal(handleWake(readReminders(saved), at(1, 10, 8)).due, true)
})

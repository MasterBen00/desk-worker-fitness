import { deepEqual, equal } from 'node:assert/strict'
import { test } from 'node:test'
import { breakBegan, breakTag, notifyStatus, sendNotification } from '../src/notifications.ts'
import { defaultReminders, handleWake } from '../src/reminders.ts'

const minute = 60_000
const start = new Date(2026, 5, 1, 9).getTime()
const running = { settings: defaultReminders, next: start + 60 * minute, due: false }

function countNotifications(state, times) {
  let sent = 0
  for (const now of times) {
    const after = handleWake(state, now)
    if (breakBegan(state, after)) sent++
    state = after
  }
  return { sent, state }
}

test('reports notifications as on only with both the saved choice and permission', () => {
  equal(notifyStatus(undefined, true), 'unsupported')
  equal(notifyStatus('denied', true), 'blocked')
  equal(notifyStatus('default', true), 'off')
  equal(notifyStatus('granted', false), 'off')
  equal(notifyStatus('granted', true), 'on')
})

test('sends one notification per break, including after hours of sleep', () => {
  const ticks = [59, 60, 60.01, 61, 90].map(value => start + value * minute)
  equal(countNotifications(running, ticks).sent, 1)
  const slept = countNotifications(running, [start + 10 * minute, start + 400 * minute, start + 401 * minute, start + 900 * minute])
  equal(slept.sent, 1)
  const dismissed = { ...slept.state, due: false, next: start + 960 * minute }
  equal(countNotifications(dismissed, [start + 959 * minute, start + 960 * minute, start + 961 * minute]).sent, 1)
})

test('stays quiet while paused for a meeting, stopped, or already due on load', () => {
  const end = start + 180 * minute
  const paused = { ...running, next: end, pausedUntil: end }
  equal(countNotifications(paused, [start + 60 * minute, start + 120 * minute, end - 1]).sent, 0)
  equal(countNotifications({ ...running, next: 0 }, [start + 600 * minute]).sent, 0)
  equal(countNotifications({ ...running, due: true }, [start + 61 * minute]).sent, 0)
})

test('sends only with permission and survives browsers that refuse the constructor', () => {
  const sent = []
  class Api {
    static permission = 'granted'
    constructor(title, options) { sent.push([title, options.tag]) }
  }
  sendNotification(Api, 'Break', 'Move', breakTag(running))
  deepEqual(sent, [['Break', 'desk-break-' + running.next]])
  Api.permission = 'denied'
  equal(sendNotification(Api, 'Break', 'Move', 'x'), null)
  equal(sent.length, 1)
  class Refuses {
    static permission = 'granted'
    constructor() { throw new TypeError('Illegal constructor') }
  }
  equal(sendNotification(Refuses, 'Break', 'Move', 'x'), null)
  equal(sendNotification(undefined, 'Break', 'Move', 'x'), null)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { streak, growSteps, countdown } from '../src/activity.ts'

test('an unfinished today preserves yesterday’s streak, but gaps end it', () => {
  const history = { '2025-12-31': { routine: true, steps: 0 }, '2026-01-01': { routine: true, steps: 1 } }
  assert.equal(streak(history, '2026-01-02'), 2)
  assert.equal(streak(history, '2026-01-03'), 0)
})
test('step entries must be positive whole numbers', () => {
  assert.equal(growSteps(10, 2), 12)
  assert.equal(growSteps(10, 0), null)
  assert.equal(growSteps(10, 2.5), null)
  assert.equal(growSteps(10, Infinity), null)
})
test('timer rounds up and stops at zero', () => {
  assert.equal(countdown(2500, 1000), '00:02')
  assert.equal(countdown(1000, 2500), '00:00')
})

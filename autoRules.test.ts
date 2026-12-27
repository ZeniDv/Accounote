import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isDue, sha256, toPrune } from './autoRules'

test('schedule follows local calendar days', () => {
  const last = new Date(2027, 0, 1, 23, 59).toISOString()
  assert.equal(isDue('manual', undefined, '2027-01-02'), false)
  assert.equal(isDue('daily', undefined, '2027-01-01'), true)
  assert.equal(isDue('daily', last, '2027-01-01'), false)
  assert.equal(isDue('daily', last, '2027-01-02'), true)
  assert.equal(isDue('weekly', last, '2027-01-07'), false)
  assert.equal(isDue('weekly', last, '2027-01-08'), true)
})
test('keeps the newest 3 to 5 snapshots', () => {
  const items = [1,2,3,4,5,6,7].map(n => ({ id: String(n), createdAt: `2027-01-0${n}` }))
  assert.deepEqual(toPrune(items, 3), ['4','3','2','1'])
  assert.deepEqual(toPrune(items, 99), ['2','1'])
  assert.deepEqual(toPrune(items, 0).length, 4)
})
test('hash detects a changed byte', async () => {
  assert.notEqual(await sha256(new Uint8Array([1])), await sha256(new Uint8Array([2])))
})

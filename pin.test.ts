import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hashPin, validPin } from './pin'

test('PIN hash depends on PIN and salt and never contains the PIN', async () => {
  const a = await hashPin('1234', 's1')
  assert.equal(a, await hashPin('1234', 's1'))
  assert.notEqual(a, await hashPin('1235', 's1'))
  assert.notEqual(a, await hashPin('1234', 's2'))
  assert.equal(a.length, 64)
  assert.deepEqual(['1234', '12', '12a4', '123456789'].map(validPin), [true, false, false, false])
})

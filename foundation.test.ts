import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays, localDate } from '../src/lib/dates'
import { defaultErrorCategories, defaultSubjects } from '../src/db/seed'

test('local date uses the calendar day', () => assert.equal(localDate(new Date(2026, 11, 31, 23, 59)), '2026-12-31'))
test('adding days crosses year and leap day', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
})
test('six subjects and four error categories with unique ids', () => {
  assert.deepEqual(defaultSubjects.map(s => s.code), ['FAR','AFAR','AUD','TAX','RFBT','MAS'])
  assert.equal(new Set(defaultSubjects.map(s => s.id)).size, 6)
  assert.equal(defaultErrorCategories.length, 4)
})

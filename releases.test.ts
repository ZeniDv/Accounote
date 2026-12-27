import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { releases, releasesToShow } from './releases'

const v = (list: typeof releases) => list.map(r => r.version)
test('What’s New shows once, only to users who upgraded', () => {
  assert.deepEqual(v(releasesToShow(undefined, '1.3.0', false)), [])
  assert.deepEqual(v(releasesToShow(undefined, '1.3.0', true)), ['1.3.0'])
  assert.deepEqual(v(releasesToShow('1.2.0', '1.3.0', true)), ['1.3.0'])
  assert.deepEqual(v(releasesToShow('1.3.0', '1.3.0', true)), [])
  assert.deepEqual(v(releasesToShow('1.10.0', '1.3.0', true)), [])
})
test('the current package version has release notes', () => {
  assert.equal(releases[0].version, JSON.parse(readFileSync('package.json', 'utf8')).version)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { builtIns, composePrompt, example, mergeProfiles, outputRules } from './promptProfiles'
import { readJson, validate } from './testbank'

test('three profiles keep their difficulty splits and wording rule', () => {
  assert.deepEqual(builtIns.map(p => p.text.match(/Difficulty split: ([^\n]*)\./)![1]), ['15% Easy / 55% Moderate / 30% Hard', '15% Easy / 55% Moderate / 30% Hard', '10% Easy / 40% Moderate / 50% Hard'])
  for (const part of ['About 60% of statements use one or two wording devices.', '"only", "always", "never"', '"except"', '"unless"', 'Never use them to create trick questions']) assert.ok(builtIns[2].text.includes(part), part)
})
test('the example given to the AI imports without errors or warnings', () => {
  assert.deepEqual(validate(readJson(JSON.stringify(example))), [])
  assert.ok(outputRules.includes(JSON.stringify(example)))
})
test('a copied prompt has the profile, the request and the output rules', () => {
  const out = composePrompt(builtIns[0].text, { subject: 'FAR', count: '20', coverage: 'Leases', start: '26' })
  for (const part of [builtIns[0].text, 'exactly 20', 'starting at 26', 'Coverage: Leases', 'ACCOUNOTE OUTPUT REQUIREMENT']) assert.ok(out.includes(part))
  assert.match(composePrompt('x', { subject: '', count: '', coverage: '', start: '1' }), /ask me first/)
})
test('editing and restoring a built-in, and own copies', () => {
  const list = mergeProfiles([{ id: 'builtin-level1', name: 'ignored', text: 'mine' }, { id: 'x', name: 'Copy', text: 't' }])
  assert.deepEqual([list.length, list[0].text, list[0].name, list[0].edited], [4, 'mine', builtIns[0].name, true])
  assert.equal(mergeProfiles([])[0].text, builtIns[0].text)
})

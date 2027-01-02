import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validate } from './testbank'
import { addQuestion, findDuplicates, merge, move, renumber, tablesToText, textToTables } from './tbEdit'

const q = (n: number, text: string, extra: object = {}) => ({ id: `q${n}`, number: n, type: 'multiple-choice', text, choices: ['x', 'y'], answer: 'A', explanation: 'e', ...extra })
const bank = (questions: any[], extra: object = {}) => ({ accounoteTestBank: 1, title: 'T', subject: 'FAR', questions, ...extra })
const long = 'The entity bought a machine on January 1 for 500,000 with a useful life of ten years. What is the depreciation'

test('reorder then renumber keeps case links and never mutates', () => {
  const d = bank([q(1, 'a', { caseId: 'c' }), q(2, 'b')]), before = JSON.stringify(d)
  const out = renumber(move(d, 1, -1))
  assert.deepEqual(out.questions.map(x => [x.id, x.number, x.caseId]), [['q2', 1, undefined], ['q1', 2, 'c']])
  assert.equal(JSON.stringify(d), before)
  assert.equal(addQuestion(d, 'new').questions[2].number, 3)
})
test('exact and similar duplicates are reported, not removed', () => {
  const d = bank([q(1, long), q(2, long.toUpperCase()), q(3, long + ' expense'), q(4, 'What is a liability?')])
  assert.deepEqual(findDuplicates(d).map(p => [p.a, p.b, p.kind]), [[0, 1, 'exact'], [0, 2, 'similar'], [1, 2, 'similar']])
  assert.equal(d.questions.length, 4)
  const m = merge(bank([q(1, 'a', { explanation: '' }), q(2, 'a', { explanation: 'from second', answer: 'B' })]), 0, 1)
  assert.deepEqual([m.questions.length, m.questions[0].explanation, m.questions[0].answer], [1, 'from second', 'A'])
})
test('issues point at their question, and split cases warn', () => {
  const d = bank([q(1, 'a', { caseId: 'c' }), q(2, 'b'), q(3, 'c', { caseId: 'c', answer: 'Z' })], { cases: [{ id: 'c', text: 't' }] })
  const issues = validate(d)
  assert.equal(issues.find(i => i.level === 'error')?.index, 2)
  assert.match(issues.map(i => i.message).join(), /not next to each other/)
})
test('tables survive a text round trip', () => {
  const tables = [{ title: 'Entry', columns: ['Account', 'Debit', 'Credit'], rows: [['Cash', '100', ''], ['Sales', '', '100']] }]
  assert.deepEqual(textToTables(tablesToText(tables)), tables)
})
test('duplicate search handles 250 questions', () => {
  assert.equal(findDuplicates(bank(Array.from({ length: 250 }, (_, i) => q(i + 1, `Distinct question number ${i} about topic ${i * 7}`, { choices: [`a${i}`, `b${i}`] })))).length, 0)
})

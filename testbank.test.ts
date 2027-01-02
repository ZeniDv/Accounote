import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseRich, readJson, sample, summarize, validate } from './testbank'

const q = (n: number, extra: object = {}) => ({ id: `q${n}`, number: n, type: 'multiple-choice', text: `Question ${n}`, choices: ['x', 'y'], answer: 'A', explanation: 'e', ...extra })
const bank = (questions: unknown[], extra: object = {}) => ({ accounoteTestBank: 1, title: 'T', subject: 'FAR', questions, ...extra })
const errors = (data: unknown) => validate(data).filter(i => i.level === 'error').map(i => `${i.where}: ${i.message}`).join('\n')

test('the sample and a mixed bank pass', () => {
  assert.deepEqual(validate(readJson('```json\n' + sample + '\n```')), [])
  assert.deepEqual(validate(bank([q(1), q(2, { type: 'true-false', choices: undefined, answer: false }), q(3, { type: 'enumeration', choices: undefined, answer: ['a', 'b'] }),
    q(4, { type: 'computational', choices: undefined, answer: 18000 }), q(5, { type: 'identification', choices: undefined, answer: 'Accrual' }), q(6, { type: 'short-answer', choices: undefined, answer: 'Because' })])), [])
})
test('broken JSON is refused with a message', () => {
  assert.throws(() => readJson('{"title":'), /No JSON|broken/)
  assert.throws(() => readJson('{"a":1,}'), /broken/)
})
test('missing answers, choices, duplicate IDs, numbering and references are errors', () => {
  const out = errors(bank([q(1, { answer: '' }), q(2, { choices: undefined }), q(3, { id: 'q1' }), q(3, { id: 'z' }), q(5, { answer: 'D' }), q(6, { caseId: 'nope' }), q(7, { type: 'matching' }), 'junk']))
  for (const part of ['correct answer is missing', 'two choices are required', 'Duplicate ID', 'used twice', 'does not match a choice', 'does not exist', 'Unsupported question type', 'not a JSON object']) assert.ok(out.includes(part), part)
})
test('bad tables are errors', () => {
  assert.match(errors(bank([q(1, { tables: [{ columns: ['a', 'b'], rows: [['1']] }] })])), /row 1 needs exactly 2 cells/)
})
test('checking never changes the input', () => {
  const data = bank([q(1, { answer: 'Z' })]), before = JSON.stringify(data)
  validate(data)
  assert.equal(JSON.stringify(data), before)
})
test('250 questions are checked and counted', () => {
  const data = bank(Array.from({ length: 250 }, (_, i) => q(i + 1, { difficulty: 'easy' })))
  assert.equal(errors(data), '')
  assert.deepEqual(summarize(data).byDifficulty, [['easy', 250]])
})
test('formatting markers, and blanks or arithmetic stay plain', () => {
  assert.deepEqual(parseRich('a **b __c__** *d* x^{2}').map(s => [s.text, s.bold, s.underline, s.italic, s.sup].map(v => v ?? false)),
    [['a ', false, false, false, false], ['b ', true, false, false, false], ['c', true, true, false, false], [' ', false, false, false, false], ['d', false, false, true, false], [' x', false, false, false, false], ['2', false, false, false, true]])
  for (const plain of ['Fill in: ______ and ______', '5 * 3 * 2', '<b onclick=x>no</b>']) assert.deepEqual(parseRich(plain), [{ text: plain }])
})

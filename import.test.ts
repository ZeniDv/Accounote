import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duplicates, fullQuestion, itemErrors, parseImport } from './importer'
import { answerKind, eligible, grade, repeated, score } from './mock'
import { prompts } from './prompts'

const item = { subject: 'far', topic: 'PPE', question: 'Depreciation?', choices: ['A. 10', '20'], studentAnswer: 'A', correctAnswer: 'B', explanation: 'x', mistakeReason: 'y', errorType: 'Carelessness', status: 'incorrect' }
test('parses fenced JSON with several entries and keeps invalid ones', () => {
  const list = parseImport('Here:\n```json\n' + JSON.stringify({ accounote: 1, items: [item, { question: '' }] }) + '\n```')
  assert.equal(list.length, 2)
  assert.deepEqual(itemErrors(list[0]), [])
  assert.equal(itemErrors(list[1]).length, 5)
  assert.equal(fullQuestion(list[0]), 'Depreciation?\nA. 10\nB. 20')
  assert.deepEqual(duplicates([list[0], list[0]], []), [false, true])
  assert.deepEqual(duplicates([list[0]], ['depreciation? a. 10 b. 20']), [true])
})
test('broken or empty input gives a clear error', () => {
  for (const [text, message] of [['hello', /No JSON/], ['{"items":[{"question":"a"}', /broken|No JSON/], ['{"items":[]}', /No "items"/]] as const) assert.throws(() => parseImport(text), message)
})
test('every prompt asks for the same format', () => {
  assert.equal(new Set(prompts.map(p => p.text.slice(p.text.indexOf('Reply with ONLY')))).size, 1)
})
test('grading and history', () => {
  const p = (correctAnswer: string, choices?: string[]) => ({ correctAnswer, choices }) as any
  assert.equal(grade(p('B', ['10', '20']), 'B'), true)
  assert.equal(grade(p('20', ['10', '20']), 'A'), false)
  assert.equal(grade(p('₱18,000.00'), '18000'), true)
  assert.equal(grade(p('18000'), ''), false)
  assert.equal(answerKind(p('Because the control passed')), 'self')
  assert.equal(grade(p('Because'), 'my words'), null)
  assert.equal(eligible({ incorrectAttempts: 0, totalAttempts: 2 } as any), false)
  const r = [{ problemId: 'a', answer: '', correct: false }, { problemId: 'b', answer: '', correct: true }]
  assert.equal(score(r), 50)
  assert.deepEqual(repeated([r, r]), [['a', 2]])
})

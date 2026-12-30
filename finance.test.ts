import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bankTool, reconcile } from './bankrec'
import { check, compare, exercises, generate, templates } from './journal'
import { evaluate, ratios, ratioTool } from './ratios'

const v = { ...ratioTool.defaults, ca: '300000', cl: '150000', cash: '50000', ar: '70000', arBeg: '50000', creditSales: '600000', netIncome: '80000', equity: '400000', weighted: '10000', price: '120', assets: '500000', liabilities: '100000' }
const value = (id: string, x = v) => evaluate(ratios.find(r => r.id === id)!, x)
test('ratios, averages and limitations', () => {
  assert.equal(value('current').shown, '2.00×')
  assert.equal(value('quick').shown, '0.80×')
  assert.equal(value('arTurn').shown, '10.00×')
  assert.equal(value('acp').shown, '36.50 days')
  assert.equal(value('eps').shown, '₱8.00')
  assert.equal(value('pe').shown, '15.00×')
  assert.match(value('roe').notes!.join(), /Ending balance used/)
  assert.match(value('current', { ...v, cl: '0' }).reason!, /zero/)
  assert.match(value('pe', { ...v, netIncome: '-5' }).reason!, /negative/)
  assert.match(value('dscr').reason!, /Needs/)
  assert.ok(ratioTool.compute({ ...v, compare: 'yes', ca_prev: '200000', cl_prev: '160000' }).rows.some(r => r[0] === 'Current ratio' && r[3] === '+0.75'))
})
const items = JSON.stringify([['dit', '20000'], ['oc', '15000'], ['collection', '10000'], ['charge', '500'], ['nsf', '4500']].map(([kind, amount]) => ({ kind, amount, note: '' })))
test('bank reconciliation keeps bank and book items apart', () => {
  const r = reconcile('95000', '95000', items)
  assert.deepEqual([r.adjustedBank, r.adjustedBook, r.difference], [100000, 100000, 0])
  const out = bankTool.compute({ bank: '95000', book: '96000', items })
  assert.equal(out.explanation.entries.length, 3)
  assert.match(out.warnings[0], /Unresolved difference of ₱1,000.00/)
})
test('every guided type and exercise balances', () => {
  for (const t of templates) assert.deepEqual(check(generate(t.id, Object.fromEntries(t.questions.filter(q => !q.options).map((q, i) => [q.key, String(100 * (i + 1))])))).problems, [], t.id)
  for (const e of exercises) assert.equal(compare(generate(e.template, e.answers), generate(e.template, e.answers)).correct, true, e.id)
})
test('practice feedback names the mistake', () => {
  const right = generate('buy', { what: 'Equipment', amount: '45000', how: 'On account' })
  const flipped = right.map(l => ({ ...l, side: l.side === 'Dr' ? 'Cr' as const : 'Dr' as const }))
  assert.match(compare(flipped, right).feedback.join(), /Wrong direction/)
  assert.match(compare([right[0], { ...right[1], account: 'Cash' }], right).feedback.join(), /Missing: credit Accounts Payable.*Not needed: Cash/s)
  assert.match(check([right[0], { ...right[1], amount: '1' }]).problems.join(), /differ/)
})

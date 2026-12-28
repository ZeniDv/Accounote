import { test } from 'node:test'
import assert from 'node:assert/strict'
import { amortize, headers, type Inputs } from './amortization'
import { viewSaved, warnings } from './calc'
import { explainAmortization } from './explain'

const base: Inputs = { kind: 'loan', amount: '100000', stated: '10', market: '', years: '3', perYear: '1', timing: 'end', start: '2027-01-01', rounding: 'cents', method: 'effective', payment: '', usefulLife: '' }
const get = (x: Partial<Inputs>) => { const i = { ...base, ...x }; const r = amortize(i); return { r, e: explainAmortization(i, r) } }

test('every journal entry balances', () => {
  for (const x of [{}, { payment: '5000' }, { stated: '0', market: '10' }, { kind: 'bond', stated: '8', market: '10' }, { kind: 'bond', stated: '10', market: '8' }, { kind: 'lease', stated: '', market: '8', amount: '10000' }, { kind: 'lease', stated: '', market: '8', timing: 'begin' }] as Partial<Inputs>[])
    for (const entry of get(x).e.entries) {
      const sum = (k: 'debit' | 'credit') => entry.lines.reduce((s, l) => s + Math.round((l[k] ?? 0) * 100), 0)
      assert.ok(sum('debit') > 0)
      assert.equal(sum('debit'), sum('credit'), `${JSON.stringify(x)} ${entry.title}`)
    }
})
test('explanation uses the actual figures', () => {
  const { e } = get({ kind: 'bond', stated: '8', market: '10', years: '5', perYear: '2' })
  assert.equal(e.formulas[1].result, '₱92,278.27')
  assert.match(e.steps[0], /₱92,278.27 × 5% = ₱4,613.91/)
})
test('balloon and negative amortization warn but still calculate', () => {
  const big = get({ payment: '20000' }).r
  assert.equal(big.rows[2].cash, 86900)
  assert.match(warnings('loan', big, false).join(), /Balloon/)
  assert.deepEqual(warnings('loan', get({}).r, false), [])
  const neg = get({ payment: '5000' }).r
  assert.ok(neg.reconciled && neg.rows[0].ending > 100000)
  assert.match(warnings('loan', neg, false).join(), /Negative amortization/)
})
test('records saved before v1.4.0 still display', () => {
  const row = Object.fromEntries(headers('bond').map((h, i) => [h, i]))
  const v = viewSaved({ id: 'a', name: 'old', createdAt: '', updatedAt: '', inputs: { kind: 'bond', amount: '5' }, rows: [row] })
  assert.deepEqual([v.tool, v.columns.length, v.rows[0][6]], ['bond', 7, 6])
})

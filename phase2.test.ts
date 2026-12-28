import { test } from 'node:test'
import assert from 'node:assert/strict'
import { amortize, round2, type Inputs } from './amortization'
import { depreciate, depreciationTool } from './depreciation'
import { explainAmortization } from './explain'
import { solveTvm, tvmTool } from './tvm'

const t = (x: object) => solveTvm({ ...tvmTool.defaults, years: '3', rate: '10', ...x }).answer
test('single sum', () => {
  assert.equal(round2(t({ solve: 'fv', pv: '100000' })), 133100)
  assert.equal(round2(t({ solve: 'pv', fv: '100000' })), 75131.48)
  assert.equal(round2(t({ solve: 'rate', pv: '100000', fv: '133100' })), 10)
  assert.equal(+t({ solve: 'n', pv: '100', fv: '200' }).toFixed(4), 7.2725)
})
test('annuities, ordinary and due', () => {
  const a = { kind: 'annuity', solve: 'value', pmt: '10000', rate: '8', years: '5' }
  assert.deepEqual([t(a), t({ ...a, timing: 'begin' }), t({ ...a, basis: 'fv' }), t({ ...a, basis: 'fv', timing: 'begin' })].map(round2), [39927.1, 43121.27, 58666.01, 63359.29])
  assert.equal(round2(t({ ...a, solve: 'payment', value: '39927.10' })), 10000)
  assert.equal(+t({ ...a, solve: 'rate', value: '39927.10' }).toFixed(3), 8)
  assert.equal(+t({ ...a, solve: 'n', value: '39927.10' }).toFixed(3), 5)
  assert.throws(() => t({ ...a, solve: 'rate', value: '60000' }), /No single positive rate/)
  assert.throws(() => t({ ...a, solve: 'n', value: '200000' }), /never reach/)
})
const d = (x: object) => depreciate({ ...depreciationTool.defaults, cost: '100000', residual: '10000', life: '5', ...x }).rows.map(r => r.expense)
test('depreciation methods', () => {
  assert.deepEqual(d({}), [18000, 18000, 18000, 18000, 18000])
  assert.deepEqual(d({ method: 'ddb' }), [40000, 24000, 14400, 8640, 2960])
  assert.deepEqual(d({ method: 'syd' }), [30000, 24000, 18000, 12000, 6000])
  assert.deepEqual(d({ method: 'units', totalUnits: '100000', unitsPerYear: '20000 30000' }), [18000, 27000])
})
test('change in estimate is prospective', () => {
  assert.deepEqual(d({ changeYear: '3', newLife: '4', newResidual: '4000' }), [18000, 18000, 15000, 15000, 15000, 15000])
})
const base: Inputs = { kind: 'bond', amount: '100000', stated: '8', market: '', years: '5', perYear: '2', timing: 'end', start: '2027-01-01', rounding: 'cents', method: 'effective', payment: '', usefulLife: '' }
test('bond yield to maturity from price', () => {
  const r = amortize({ ...base, price: '92278.27' })
  assert.equal((r.rate * 200).toFixed(4), '10.0000')
  assert.ok(r.reconciled)
  assert.equal(r.rows[0].interest, 4613.91)
  assert.throws(() => amortize({ ...base, price: '200000' }), /no positive yield/)
  assert.throws(() => amortize({ ...base, price: '90000', market: '10' }), /not both/)
})
test('lease with residual payment, costs and incentives', () => {
  const i: Inputs = { ...base, kind: 'lease', amount: '10000', stated: '', market: '8', perYear: '1', residual: '5000', directCosts: '2000', incentives: '500' }
  const r = amortize(i)
  assert.equal(r.initial, 43330.02)
  assert.equal(r.rou, 44830.02)
  assert.equal(r.rows[4].cash, 15000)
  assert.ok(r.reconciled)
  for (const e of [...explainAmortization(i, r).entries, ...depreciationTool.compute({ ...depreciationTool.defaults, cost: '100000', life: '5' }).explanation.entries])
    assert.equal(e.lines.reduce((s, l) => s + Math.round(((l.debit ?? 0) - (l.credit ?? 0)) * 100), 0), 0, e.title)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMonths, amortize, round2, type Inputs } from './amortization'
import { toCsv } from './csv'

const base: Inputs = { kind: 'loan', amount: '100000', stated: '10', market: '', years: '3', perYear: '1', timing: 'end', start: '2027-01-01', rounding: 'cents', method: 'effective', payment: '', usefulLife: '' }
const run = (x: Partial<Inputs>) => { const r = amortize({ ...base, ...x }); assert.ok(r.reconciled); return r }
const bond = { kind: 'bond' as const, years: '5', perYear: '2' }

test('loan: equal installments', () => {
  const r = run({})
  assert.deepEqual(r.rows.map(x => [x.cash, x.interest, x.principal, x.ending]),
    [[40211.48, 10000, 30211.48, 69788.52], [40211.48, 6978.85, 33232.63, 36555.89], [40211.48, 3655.59, 36555.89, 0]])
})
test('note with market rate above stated rate is discounted', () => {
  const r = run({ stated: '0', market: '10', payment: '' })
  assert.equal(r.initial, 82895.07)
})
test('loan: interest-only custom payment leaves a balloon; too small a payment is refused', () => {
  const r = run({ payment: '10000' })
  assert.equal(r.rows[2].cash, 110000)
  assert.throws(() => amortize({ ...base, payment: '5000' }), /does not cover/)
})
test('bond discount, effective interest', () => {
  const r = run({ ...bond, stated: '8', market: '10' })
  assert.equal(r.initial, 92278.27)
  assert.deepEqual([r.rows[0].cash, r.rows[0].interest, r.rows[0].principal], [4000, 4613.91, 613.91])
  assert.equal(r.rows[9].ending, 100000)
})
test('bond premium, effective interest', () => {
  const r = run({ ...bond, stated: '10', market: '8' })
  assert.equal(r.initial, 108110.9)
  assert.deepEqual([r.rows[0].interest, r.rows[0].principal], [4324.44, -675.56])
  assert.equal(r.rows[9].ending, 100000)
})
test('bond straight-line, discount and premium', () => {
  const d = run({ ...bond, stated: '8', market: '10', method: 'straight' })
  assert.deepEqual([d.rows[0].interest, d.rows[0].principal], [4772.17, 772.17])
  const p = run({ ...bond, stated: '10', market: '8', method: 'straight' })
  assert.equal(p.rows[0].principal, -811.09)
})
test('lease: ordinary and due', () => {
  const lease = { kind: 'lease' as const, amount: '10000', stated: '', market: '8', years: '5' }
  const end = run(lease), begin = run({ ...lease, timing: 'begin' })
  assert.equal(end.initial, 39927.1)
  assert.equal(end.rows[0].interest, 3194.17)
  assert.equal(begin.initial, 43121.27)
  assert.deepEqual([begin.rows[0].interest, begin.rows[0].principal, begin.rows[0].date], [0, 10000, '2027-01-01'])
  assert.ok(end.notes.some(n => n.includes('7,985.42')))
})
test('unrounded mode still closes', () => {
  const r = run({ rounding: 'unrounded', years: '30', perYear: '12' })
  assert.equal(round2(r.rows[359].ending), 0)
})
test('month-end dates and bad input', () => {
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28')
  assert.equal(addMonths('2027-01-31', 2), '2027-03-31')
  assert.throws(() => amortize({ ...base, years: '1.3' }), /whole number/)
})
test('csv escapes text and keeps negative numbers', () => {
  assert.equal(toCsv([['a,b', '=1', -5]]), '\uFEFF"a,b",\'=1,-5')
})
test('interest-only note issued at a discount accretes toward face', () => {
  const r = run({ stated: '5', market: '10', payment: '5000' })
  assert.ok(r.initial < 100000 && r.rows[0].principal < 0)
  assert.equal(r.rows[2].cash, 105000)
})

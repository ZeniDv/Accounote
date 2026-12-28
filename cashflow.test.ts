import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cashflowTool, solveFlows, type Flow } from './cashflow'

const f = (date: string, type: Flow['type'], amount = ''): Flow => ({ date, type, amount })
const years = (type: Flow['type'], amount = '') => [2028, 2029, 2030].map(y => f(`${y}-01-01`, type, amount))
const go = (x: Record<string, string>, flows: Flow[] = []) => solveFlows({ ...cashflowTool.defaults, principal: '100000', rate: '10', start: '2027-01-01', flows: JSON.stringify(flows), ...x })

test('regular payments match the ordinary schedule', () => {
  const r = go({}, years('payment', '40211.48'))
  assert.deepEqual(r.rows.map(x => x.interest), [10000, 6978.85, 3655.59])
  assert.equal(r.ending, 0)
})
test('solve present value, payment and rate', () => {
  assert.ok(Math.abs(go({ solve: 'pv' }, years('payment', '40211.48')).principal - 100000) < 0.02)
  assert.equal(go({ solve: 'payment' }, years('unknown')).unknown, 40211.48)
  assert.ok(Math.abs(go({ solve: 'rate' }, years('payment', '40211.48')).rate - 0.1) < 1e-5)
})
test('number of payments and payoff date', () => {
  const r = go({ solve: 'count', pmt: '40000', every: '12' })
  assert.deepEqual([r.rows.length, r.rows[3].cash, r.rows[3].date], [4, 770, '2031-01-01'])
  assert.throws(() => go({ solve: 'count', pmt: '10000', every: '12' }), /never repaid/)
})
test('irregular principal, interest only and a rate change', () => {
  const r = go({ rate: '12' }, [f('2027-07-01', 'principal', '50000'), f('2028-01-01', 'balance')])
  assert.deepEqual(r.rows.map(x => x.cash), [56000, 53000])
  const c = go({}, [f('2027-07-01', 'rate', '12'), f('2028-01-01', 'interest')])
  assert.equal(c.rows[0].interest, 11000)
  assert.equal(c.ending, 100000)
})
test('effective compounding lump sum over two 365-day years', () => {
  assert.equal(go({ start: '2025-01-01', dayCount: 'effective' }, [f('2027-01-01', 'balance')]).rows[0].cash, 121000)
})
test('two valid rates are reported, not chosen', () => {
  assert.throws(() => go({ solve: 'rate', principal: '1000', start: '2025-01-01', dayCount: 'effective' }, [f('2026-01-01', 'payment', '2300'), f('2027-01-01', 'borrow', '1320')]), /10\.0000%, 20\.0000%/)
})
test('overpaying and unordered dates are refused', () => {
  assert.throws(() => go({}, [f('2028-01-01', 'payment', '200000')]), /more than is owed/)
  assert.throws(() => go({}, [f('2028-01-01', 'interest'), f('2027-01-01', 'interest')]), /in order/)
})
test('journal entries balance', () => {
  const out = cashflowTool.compute({ ...cashflowTool.defaults, principal: '100000', rate: '10', start: '2027-01-01', flows: JSON.stringify([f('2028-01-01', 'payment', '5000')]) })
  for (const e of out.explanation.entries) assert.equal(e.lines.reduce((s, l) => s + Math.round(((l.debit ?? 0) - (l.credit ?? 0)) * 100), 0), 0, e.title)
  assert.match(out.warnings.join(), /Negative amortization.*remains/s)
})

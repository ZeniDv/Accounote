import { addMonths, money, round2 } from './amortization'
import { num, type Tool, type Values } from './toolkit'

export type FlowType = 'payment' | 'principal' | 'interest' | 'balance' | 'unknown' | 'rate' | 'borrow'
export interface Flow { date: string; type: FlowType; amount: string }
export const flowTypes: [FlowType, string][] = [['payment', 'Payment (interest, then principal)'], ['principal', 'Principal repayment plus interest'], ['interest', 'Interest only'],
  ['balance', 'Pay off everything (lump sum)'], ['unknown', 'Unknown equal payment'], ['rate', 'Change annual rate (%)'], ['borrow', 'Additional borrowing']]
export const needsAmount = (t: FlowType) => !['interest', 'balance', 'unknown'].includes(t)
export function readFlows(json: string): Flow[] { try { const f = JSON.parse(json || '[]'); return Array.isArray(f) ? f : [] } catch { return [] } }

const date = /^\d{4}-\d{2}-\d{2}$/
/** Fraction of a year between two dates under the chosen convention. */
export function yearFraction(a: string, b: string, basis: string) {
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number)
  if (basis === '30360') return ((y2 - y1) * 360 + (m2 - m1) * 30 + (Math.min(d2, 30) - Math.min(d1, 30))) / 360
  return (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000 / (basis === 'act360' ? 360 : 365)
}
const interestFor = (balance: number, rate: number, t: number, basis: string) => basis === 'effective' ? balance * ((1 + rate) ** t - 1) : balance * rate * t

export interface Row { period: number; date: string; beginning: number; rate: number; cash: number; interest: number; principal: number; ending: number }
/** `check` is off while solving, when a trial figure may overpay. */
export function run(principal: number, annual: number, start: string, flows: Flow[], basis: string, fix: (n: number) => number, unknown = 0, check = true) {
  let balance = principal, rate = annual, at = start, accrued = 0, begin = principal
  const rows: Row[] = []
  for (const [i, f] of flows.entries()) {
    if (!date.test(f.date)) throw new Error(`Row ${i + 1}: choose a date.`)
    if (f.date < at) throw new Error(`Row ${i + 1}: dates must be in order, on or after the start date.`)
    accrued += interestFor(balance + (basis === 'effective' ? accrued : 0), rate, yearFraction(at, f.date, basis), basis)
    at = f.date
    const amount = needsAmount(f.type) ? num(f.amount, `amount on row ${i + 1}`) : 0
    if (f.type === 'rate') { rate = amount / 100; continue }
    const interest = fix(accrued); accrued = 0
    const cash = f.type === 'payment' ? amount : f.type === 'principal' ? fix(amount + interest) : f.type === 'interest' ? interest
      : f.type === 'balance' ? fix(balance + interest) : f.type === 'unknown' ? unknown : -amount
    let ending = fix(balance + interest - cash)
    if (check && ending < -0.01) throw new Error(`Row ${i + 1}: that pays more than is owed (${money(balance + interest)}).`)
    if (check && Math.abs(ending) <= 0.01) ending = 0
    rows.push({ period: rows.length + 1, date: f.date, beginning: begin, rate: rate * 100, cash, interest, principal: fix(cash - interest), ending })
    balance = ending; begin = ending
  }
  return { rows, ending: balance }
}
/** Payments from a start date until paid off. */
export function payoff(principal: number, annual: number, start: string, payment: number, every: number, basis: string, fix: (n: number) => number) {
  const flows: Flow[] = []
  let balance = principal, at = start
  for (let k = 1; k <= 600; k++) {
    const next = addMonths(start, k * every), interest = fix(interestFor(balance, annual, yearFraction(at, next, basis), basis))
    if (payment <= interest) throw new Error('The payment does not cover the interest, so the debt is never repaid.')
    const done = balance + interest <= payment + 0.005
    flows.push({ date: next, type: done ? 'balance' : 'payment', amount: String(payment) })
    if (done) return flows
    balance = fix(balance + interest - payment); at = next
  }
  throw new Error('It would take more than 600 payments.')
}
/** All annual rates from 0 to 1000% at which the discounted flows equal the principal. */
export function solveRate(principal: number, start: string, flows: Flow[], basis: string) {
  if (flows.some(f => f.type !== 'payment' && f.type !== 'borrow')) throw new Error('To solve the rate, use only known Payment and Additional borrowing rows.')
  const gap = (r: number) => run(principal, r, start, flows, basis, x => x, 0, false).ending   // zero when the rate is right
  const trials: string[] = [], roots: number[] = []
  if (Math.abs(gap(0)) < 0.005) roots.push(0)
  let lo = 1e-7, low = gap(lo)
  for (let i = 1; i <= 2200; i++) {
    const hi = i * 0.0047 + 1e-7, high = gap(hi)
    if (low === 0 || low * high < 0) {
      let a = lo, b = hi
      for (let k = 1; k <= 100 && b - a > 1e-11; k++) {
        const mid = (a + b) / 2, value = gap(mid)
        if (!roots.length && k <= 8) trials.push(`Trial ${k}: at ${(mid * 100).toFixed(6)}% the balance left is ${money(value)}.`)
        if (value * gap(a) > 0) a = mid; else b = mid
      }
      const root = (a + b) / 2
      if (Math.abs(gap(root)) > 0.01) throw new Error('The rate did not converge, so no answer is shown.')
      roots.push(root)
    }
    lo = hi; low = high
  }
  if (!roots.length) throw new Error('No rate between 0% and 1000% fits these cash flows.')
  if (roots.length > 1) throw new Error(`More than one rate fits (${roots.map(r => `${(r * 100).toFixed(4)}%`).join(', ')}), so no single answer is shown.`)
  trials.push(`Converged at ${(roots[0] * 100).toFixed(6)}% a year.`)
  return { rate: roots[0], trials }
}

export function solveFlows(v: Values) {
  const solve = v.solve, basis = v.dayCount, start = v.start
  const fix = v.rounding === 'unrounded' ? (x: number) => x : round2
  if (!date.test(start)) throw new Error('Choose a start date.')
  let flows = readFlows(v.flows), principal = solve === 'pv' ? 0 : num(v.principal, 'principal'), rate = solve === 'rate' ? 0 : num(v.rate, 'annual rate') / 100
  let unknown = 0, trials: string[] = []
  if (solve !== 'pv' && !principal) throw new Error('The principal must be more than zero.')
  if (solve === 'count') {
    const every = num(v.every, 'months between payments'), payment = num(v.pmt, 'payment')
    if (!Number.isInteger(every) || every < 1) throw new Error('Months between payments must be a whole number.')
    flows = payoff(principal, rate, start, payment, every, basis, fix)
  }
  if (!flows.length) throw new Error('Add at least one cash flow row.')
  const has = flows.some(f => f.type === 'unknown')
  if (has !== (solve === 'payment')) throw new Error(has ? 'Unknown payment rows are only for “Solve the payment”.' : 'Mark the rows to solve as “Unknown equal payment”.')
  // The ending balance is a straight line in the unknown, so two trial runs give it exactly.
  const line = (f: (x: number) => number, what: string) => {
    const a = f(0), b = f(1000)
    if (Math.abs(b - a) < 1e-9) throw new Error(`These rows do not determine the ${what}.`)
    const x = -a * 1000 / (b - a)
    if (!(x > 0)) throw new Error(`No positive ${what} satisfies these rows.`)
    return x
  }
  if (solve === 'pv') {
    if (flows.some(f => f.type === 'balance' || f.type === 'principal' || f.type === 'interest')) throw new Error('To solve the present value, use known Payment rows (and rate changes) only.')
    principal = round2(line(p => run(p, rate, start, flows, basis, x => x, 0, false).ending, 'present value'))
  }
  if (solve === 'payment') unknown = round2(line(x => run(principal, rate, start, flows, basis, n => n, x, false).ending, 'payment'))
  if (solve === 'rate') ({ rate, trials } = solveRate(principal, start, flows, basis))
  // Cent differences from rounding a solved figure are closed in the last payment.
  let result
  if (solve === 'pv' || solve === 'payment' || solve === 'rate') {
    result = run(principal, rate, start, flows, basis, fix, unknown, false)
    const last = result.rows[result.rows.length - 1]
    if (last && Math.abs(last.ending) < 1) { last.cash = fix(last.cash + last.ending); last.principal = fix(last.cash - last.interest); last.ending = 0; result.ending = 0 }
  } else result = run(principal, rate, start, flows, basis, fix)
  return { ...result, principal, rate, unknown, trials }
}

const peso = (n: number) => `₱${money(n)}`
const conventions: [string, string][] = [['30360', '30/360 (equal months)'], ['act365', 'Actual days / 365'], ['act360', 'Actual days / 360'], ['effective', 'Effective annual, compounded by days']]
export const cashflowTool: Tool = {
  id: 'cashflow', name: 'Irregular Cash Flows',
  defaults: { solve: 'schedule', principal: '', rate: '', start: '', dayCount: '30360', rounding: 'cents', flows: '[]', pmt: '', every: '1' },
  fields: [
    { key: 'solve', label: 'What do you need?', options: [['schedule', 'Build the schedule'], ['pv', 'Solve the present value'], ['payment', 'Solve the payment'], ['rate', 'Solve the interest rate'], ['count', 'Solve number of payments and payoff date']] },
    { key: 'principal', label: 'Principal or amount borrowed', show: v => v.solve !== 'pv' },
    { key: 'rate', label: 'Annual rate (%) at the start', show: v => v.solve !== 'rate' },
    { key: 'start', label: 'Start date', type: 'date' },
    { key: 'pmt', label: 'Regular payment', show: v => v.solve === 'count' },
    { key: 'every', label: 'Months between payments', show: v => v.solve === 'count' },
    { key: 'flows', label: 'Cash flows, in date order', type: 'flows', show: v => v.solve !== 'count' },
    { key: 'dayCount', label: 'Day count', options: conventions },
    { key: 'rounding', label: 'Rounding', options: [['cents', 'Round each row to centavos'], ['unrounded', 'Unrounded']] },
  ],
  ready: v => !!v.start && (v.solve === 'count' ? !!v.pmt.trim() : readFlows(v.flows).length > 0),
  compute(v) {
    const r = solveFlows(v), rows = r.rows, last = rows[rows.length - 1]
    if (!last) throw new Error('Add at least one payment row.')
    const interest = rows.reduce((s, x) => s + x.interest, 0), paid = rows.reduce((s, x) => s + x.cash, 0)
    const summary: [string, string][] = []
    if (v.solve === 'pv') summary.push(['Present value', peso(r.principal)])
    if (v.solve === 'payment') summary.push(['Equal payment', peso(r.unknown)])
    if (v.solve === 'rate') summary.push(['Annual rate', `${(r.rate * 100).toFixed(4)}%`])
    if (v.solve === 'count') summary.push(['Number of payments', String(rows.length)], ['Payoff date', last.date])
    summary.push(['Total interest', peso(interest)], ['Final payment', peso(last.cash)], ['Balance left', peso(r.ending)])
    const warnings: string[] = []
    const others = rows.slice(0, -1).map(x => x.cash).filter(x => x > 0).sort((a, b) => a - b)
    if (others.length && last.cash > 1.5 * others[Math.floor(others.length / 2)]) warnings.push('Balloon payment: the final payment is more than 1.5 times a typical earlier payment.')
    if (rows.some(x => x.cash >= 0 && x.cash < x.interest - 0.005)) warnings.push('Negative amortization: a payment is below the interest, so the unpaid part is added to the balance.')
    if (Math.abs(r.ending) > 0.01) warnings.push(`The rows do not fully repay the debt: ${peso(r.ending)} remains.`)
    const added = rows.reduce((s, x) => s + Math.max(0, -x.cash), 0)
    if (Math.abs(r.principal + interest + added - (paid + added) - r.ending) > 0.05) warnings.push('The schedule does not reconcile.')
    const first = rows.find(x => x.cash > 0) ?? rows[0]
    const t = yearFraction(v.start, rows[0].date, v.dayCount)
    return {
      summary, warnings,
      columns: ['Period', 'Date', 'Beginning Carrying Amount', 'Rate', 'Cash Payment', 'Interest Expense', 'Principal Reduction', 'Ending Carrying Amount'],
      rows: rows.map(x => [x.period, x.date, round2(x.beginning), `${+x.rate.toFixed(4)}%`, round2(x.cash), round2(x.interest), round2(x.principal), round2(x.ending)]),
      explanation: {
        concept: 'Effective interest on the outstanding carrying amount: interest follows the balance, the rate and the time between dates.',
        formulas: [{ name: 'Interest between dates', formula: v.dayCount === 'effective' ? 'Balance × [(1 + rate)^(days ÷ 365) − 1]' : `Balance × annual rate × time (${conventions.find(c => c[0] === v.dayCount)?.[1]})`,
          variables: 'Time is the fraction of a year between the two dates', substitution: `${peso(rows[0].beginning)}, ${+rows[0].rate.toFixed(4)}%, ${t.toFixed(6)} year`, result: peso(rows[0].interest) }],
        steps: [...r.trials, ...rows.map(x => `${x.date}: ${peso(x.beginning)} + interest ${peso(x.interest)} − cash ${peso(x.cash)} = ${peso(x.ending)}.`)],
        answer: summary.map(([k, value]) => `${k}: ${value}`).join('; ') + '.',
        treatment: 'Interest is expense for the time that has passed. Cash above the interest reduces the liability; any shortfall increases it.',
        entries: [{ title: 'Borrowing (assumes cash received, net method)', lines: [{ account: 'Cash', debit: r.principal, why: 'Cash received increases an asset.' }, { account: 'Notes (or Loans) Payable', credit: r.principal, why: 'The liability increases.' }] },
          ...(first.cash > 0 ? [{ title: `Payment on ${first.date}`, lines: [{ account: 'Interest Expense', debit: first.interest, why: 'Expense for the time that has passed.' },
            { account: 'Notes (or Loans) Payable', debit: first.principal, why: 'The liability is settled.' }, { account: 'Cash', credit: first.cash, why: 'Cash paid.' },
            { account: 'Notes (or Loans) Payable', credit: -first.principal, why: 'Unpaid interest is added to the liability.' }].filter(l => (l.debit ?? 0) > 0 || (l.credit ?? 0) > 0) }] : [])],
        reminders: ['Interest is added to the balance only on payment dates, not on rate-change dates.', 'Fees, penalties, prepayment charges and year-end accruals are not modeled.', 'Solved figures are rounded to centavos; any small difference is closed in the last payment.'],
      },
    }
  },
}

import { money, round2 } from './amortization'
import { num, type Tool, type Values } from './toolkit'

const peso = (n: number) => `₱${money(n)}`
const pct = (x: number) => `${+(x * 100).toFixed(6)}%`
/** value of a single ₱1, or of ₱1 per period */
function factor(kind: string, basis: string, r: number, n: number, due: boolean) {
  if (kind === 'single') return basis === 'pv' ? (1 + r) ** -n : (1 + r) ** n
  const f = r === 0 ? n : basis === 'pv' ? (1 - (1 + r) ** -n) / r : ((1 + r) ** n - 1) / r
  return due ? f * (1 + r) : f
}
export function solveTvm(v: Values) {
  const single = v.kind === 'single', due = !single && v.timing === 'begin', solve = v.solve, basis = v.basis
  const m = Number(v.perYear), trials: string[] = []
  // A single sum links a present and a future amount. An annuity links payments to one of them.
  const factorBasis = single ? (solve === 'pv' ? 'pv' : 'fv') : basis
  let r = solve === 'rate' ? 0 : num(v.rate, 'rate') / 100 / m
  let n = solve === 'n' ? 0 : Math.round(num(v.years, 'term') * m * 1e6) / 1e6
  if (solve !== 'n' && (n <= 0 || n > 1200)) throw new Error('The term must give between 0 and 1,200 periods.')
  if (!single && solve !== 'n' && !Number.isInteger(n)) throw new Error('An annuity needs a whole number of periods.')
  const need = (key: string, name: string) => { const x = num(v[key], name); if (!x) throw new Error(`The ${name} must be more than zero.`); return x }
  const base = single ? (solve === 'pv' ? 0 : need('pv', 'present value')) : solve === 'payment' ? 0 : need('pmt', 'payment')
  const target = single ? (solve === 'fv' ? 0 : need('fv', 'future value')) : solve === 'value' ? 0 : need('value', basis === 'pv' ? 'present value' : 'future value')
  let answer: number
  if (solve === 'fv') answer = base * factor('single', 'fv', r, n, false)
  else if (solve === 'pv') answer = target * factor('single', 'pv', r, n, false)
  else if (solve === 'value') answer = base * factor('annuity', basis, r, n, due)
  else if (solve === 'payment') answer = target / factor('annuity', basis, r, n, due)
  else if (solve === 'n') {
    if (single) { if (!r || target <= base) throw new Error('With these figures there is no positive number of periods.'); n = Math.log(target / base) / Math.log(1 + r) }
    else if (!r) n = target / base
    else {
      const k = base * (due ? 1 + r : 1), inside = basis === 'pv' ? 1 - target * r / k : 1 + target * r / k
      if (inside <= 0) throw new Error('The payments can never reach that present value at this rate.')
      n = (basis === 'pv' ? -1 : 1) * Math.log(inside) / Math.log(1 + r)
    }
    answer = n
  } else {
    if (single) { r = (target / base) ** (1 / n) - 1; if (r < 0) throw new Error('The future value is below the present value, so there is no positive rate.') }
    else {
      const at = (x: number) => base * factor('annuity', basis, x, n, due) - target
      let lo = 0, hi = 10
      if (Math.abs(at(1e-12)) < 0.005) r = 0
      else if (at(1e-12) * at(hi) > 0 || (basis === 'fv' && n === 1 && !due)) throw new Error('No single positive rate satisfies these figures.')
      else {
        const rising = at(hi) > at(1e-12)
        for (let i = 1; i <= 200; i++) {
          const mid = (lo + hi) / 2, diff = at(mid)
          if (i <= 8) trials.push(`Trial ${i}: ${pct(mid)} per period gives ${peso(diff + target)}, difference ${peso(diff)}.`)
          if ((diff > 0) === rising) hi = mid; else lo = mid
          r = mid
          if (hi - lo < 1e-12) { trials.push(`Converged after ${i} trials at ${pct(r)} per period.`); break }
        }
        if (Math.abs(at(r)) > 0.01) throw new Error('The rate did not converge, so no answer is shown.')
      }
    }
    answer = r * m * 100
  }
  if (!Number.isFinite(answer)) throw new Error('These figures are too large to calculate.')
  return { answer, r, n, single, due, factorBasis, base, target, trials }
}

const solving = (k: string) => (v: Values) => v.kind === k
const solvable = (kind: string) => kind === 'single' ? ['fv', 'pv', 'rate', 'n'] : ['value', 'payment', 'rate', 'n']
const normalize = (v: Values): Values => solvable(v.kind).includes(v.solve) ? v : { ...v, solve: solvable(v.kind)[0] }
export const tvmTool: Tool = {
  normalize,
  id: 'tvm', name: 'Present and Future Value',
  defaults: { kind: 'single', solve: 'fv', basis: 'pv', timing: 'end', pv: '', fv: '', pmt: '', value: '', rate: '', years: '', perYear: '1' },
  fields: [
    { key: 'kind', label: 'Cash flow', options: [['single', 'Single sum'], ['annuity', 'Annuity (equal payments)']] },
    { key: 'solve', label: 'Solve for', options: [['fv', 'Future value'], ['pv', 'Present value'], ['rate', 'Interest rate'], ['n', 'Number of periods']], show: solving('single') },
    { key: 'solve', label: 'Solve for', options: [['value', 'Present or future value'], ['payment', 'Payment'], ['rate', 'Interest rate'], ['n', 'Number of periods']], show: solving('annuity') },
    { key: 'basis', label: 'Annuity measured at', options: [['pv', 'Present value'], ['fv', 'Future value']], show: solving('annuity') },
    { key: 'timing', label: 'Payment timing', options: [['end', 'End of period (ordinary)'], ['begin', 'Beginning (annuity due)']], show: solving('annuity') },
    { key: 'pv', label: 'Present value', show: v => v.kind === 'single' && v.solve !== 'pv' },
    { key: 'fv', label: 'Future value', show: v => v.kind === 'single' && v.solve !== 'fv' },
    { key: 'pmt', label: 'Payment per period', show: v => v.kind === 'annuity' && v.solve !== 'payment' },
    { key: 'value', label: 'Present or future value of the annuity', show: v => v.kind === 'annuity' && v.solve !== 'value' },
    { key: 'rate', label: 'Annual rate (%)', show: v => v.solve !== 'rate' },
    { key: 'years', label: 'Term in years', show: v => v.solve !== 'n' },
    { key: 'perYear', label: 'Compounding and payments per year', options: [['1', 'Annual'], ['2', 'Semi-annual'], ['4', 'Quarterly'], ['12', 'Monthly']] },
  ],
  ready: v => v.solve === 'n' ? !!v.rate.trim() : !!v.years.trim(),
  compute(v) {
    const n = normalize(v), solve = n.solve
    const x = solveTvm(n)
    const label = solve === 'n' ? 'Number of periods' : solve === 'rate' ? 'Annual rate (nominal)' : solve === 'payment' ? 'Payment per period' : (x.single ? solve : x.factorBasis) === 'pv' ? 'Present value' : 'Future value'
    const shown = solve === 'n' ? `${x.answer.toFixed(4)} periods (${(x.answer / Number(v.perYear)).toFixed(4)} years)` : solve === 'rate' ? `${x.answer.toFixed(4)}%` : peso(round2(x.answer))
    const due = x.due ? ` × (1 + r)` : ''
    const formula = x.single ? (solve === 'pv' ? 'PV = FV × (1 + r)^−n' : solve === 'fv' ? 'FV = PV × (1 + r)^n' : solve === 'rate' ? 'r = (FV ÷ PV)^(1/n) − 1' : 'n = ln(FV ÷ PV) ÷ ln(1 + r)')
      : x.factorBasis === 'pv' ? `PV = PMT × [1 − (1 + r)^−n] ÷ r${due}` : `FV = PMT × [(1 + r)^n − 1] ÷ r${due}`
    const inputs = [x.base ? `${x.single ? 'PV' : 'PMT'} = ${peso(x.base)}` : '', x.target ? `${x.single ? 'FV' : x.factorBasis.toUpperCase()} = ${peso(x.target)}` : '',
      solve !== 'rate' ? `r = ${pct(x.r)}` : '', solve !== 'n' ? `n = ${x.n}` : ''].filter(Boolean).join(', ')
    return {
      summary: [[label, shown], ['Rate per period', pct(x.r)], ['Periods', String(+x.n.toFixed(4))]], columns: [], rows: [],
      warnings: solve === 'n' && !Number.isInteger(+x.n.toFixed(6)) ? ['The number of periods is not whole, so the final period or payment would differ.'] : [],
      explanation: {
        concept: 'Time value of money: a peso received now can earn interest, so amounts at different dates must be compounded or discounted before comparing them.',
        formulas: [{ name: label, formula, variables: 'r = rate per period (annual rate ÷ periods per year), n = number of periods', substitution: inputs, result: shown }],
        steps: [...(solve !== 'rate' ? [`Rate per period: ${v.rate}% ÷ ${v.perYear} = ${pct(x.r)}.`] : []), ...(solve !== 'n' ? [`Periods: ${v.years} × ${v.perYear} = ${x.n}.`] : []),
          ...(solve === 'value' || solve === 'payment' ? [`Annuity factor = ${factor('annuity', x.factorBasis, x.r, x.n, x.due).toFixed(6)}.`] : []), ...x.trials, `Result: ${shown}.`],
        answer: `${label}: ${shown}.`, treatment: 'This is a measurement only. No journal entry is made until there is an actual transaction, such as borrowing, investing or leasing.',
        entries: [], reminders: ['Match the rate and the number of periods to the compounding frequency.', x.single ? 'Compounding is assumed, not simple interest.' : x.due ? 'Annuity due: each payment earns or discounts one period differently from an ordinary annuity.' : 'Ordinary annuity: payments fall at the end of each period.'],
      },
    }
  },
}

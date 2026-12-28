import { money, type Inputs, type Result } from './amortization'

export interface EntryLine { account: string; debit?: number; credit?: number; why: string }
export interface Explanation {
  concept: string
  formulas: { name: string; formula: string; variables: string; substitution: string; result: string }[]
  steps: string[]; answer: string; treatment: string
  entries: { title: string; lines: EntryLine[] }[]
  reminders: string[]
}
const peso = (n: number) => `₱${money(n)}`
const c = (n: number) => Math.round(n * 100) / 100
const lines = (list: EntryLine[]) => list.filter(l => (l.debit ?? 0) > 0 || (l.credit ?? 0) > 0)

export function explainAmortization(i: Inputs, r: Result): Explanation {
  const bond = i.kind === 'bond', lease = i.kind === 'lease', due = !bond && i.timing === 'begin'
  const m = Number(i.perYear), n = Math.round(Number(i.years) * m), amount = Number(i.amount.replace(/[,₱ ]/g, ''))
  const stated = lease ? 0 : Number(i.stated) / 100 / m, rate = r.rate
  const pct = (x: number) => `${+(x * 100).toFixed(6)}%`
  const pv = (x: number) => x === 0 ? `${n}` : `[1 − (1 + ${pct(x)})^−${n}] ÷ ${pct(x)}${due ? ` × (1 + ${pct(x)})` : ''}`
  const first = r.rows[0], last = r.rows[r.rows.length - 1]
  const formulas: Explanation['formulas'] = []
  const variables = `r = rate per period (annual rate ÷ ${m}), n = number of periods (${i.years} years × ${m} = ${n})`
  if (bond) {
    const coupon = first.cash
    formulas.push({ name: 'Coupon per period', formula: 'Face × stated rate per period', variables, substitution: `${peso(amount)} × ${pct(stated)}`, result: peso(coupon) },
      { name: 'Issue price', formula: 'Coupon × PV of ordinary annuity + Face × (1 + r)^−n', variables, substitution: `${peso(coupon)} × ${pv(rate)} + ${peso(amount)} × (1 + ${pct(rate)})^−${n}`, result: peso(r.initial) })
  } else if (lease) {
    formulas.push({ name: 'Lease liability', formula: `Payment × PV of ${due ? 'annuity due' : 'ordinary annuity'}`, variables, substitution: `${peso(amount)} × ${pv(rate)}`, result: peso(r.initial) })
  } else {
    const custom = i.payment.trim() !== '' && Number(i.payment.replace(/[,₱ ]/g, '')) > 0
    formulas.push(custom ? { name: 'Payment', formula: 'Given by the problem', variables, substitution: 'Custom payment you entered', result: peso(first.cash) }
      : { name: 'Payment', formula: 'Principal ÷ PV of annuity at the stated rate', variables, substitution: `${peso(amount)} ÷ ${pv(stated)}`, result: peso(first.cash) })
    if (rate !== stated) formulas.push({ name: 'Carrying amount at issue', formula: 'Σ contract payment × (1 + r)^−t at the market rate', variables, substitution: `The contract payments discounted at ${pct(rate)}`, result: peso(r.initial) })
  }
  if (r.trials.length) formulas.unshift({ name: 'Yield to maturity (solved by bisection)', formula: 'Find r where coupon × PV of annuity + face × (1 + r)^−n = price', variables, substitution: `Price = ${peso(r.initial)}`, result: `${pct(rate)} per period` })
  if (r.residual) formulas.push({ name: 'Residual payment included above', formula: 'Residual × (1 + r)^−n', variables, substitution: `${peso(r.residual)} × (1 + ${pct(rate)})^−${n}`, result: peso(r.residual * (1 + rate) ** -n) })
  const show = r.rows.length > 4 ? [...r.rows.slice(0, 3), last] : r.rows
  const steps = [...r.trials, ...show.map(x => `Period ${x.period}: interest ${due && x.period === 1 ? '= 0 (paid at the start, no time has passed)' : `${peso(x.beginning)} × ${pct(rate)} = ${peso(x.interest)}`}${x === last ? ' (final period adjusted to close the balance)' : ''}; ${bond ? 'amortization = interest − cash' : 'principal = cash − interest'} = ${peso(x.principal)}; ending = ${peso(x.ending)}.`)]

  const name = lease ? 'Lease Liability' : bond ? 'Bonds Payable' : 'Notes (or Loans) Payable'
  const entries: Explanation['entries'] = []
  if (bond) {
    const diff = c(amount - r.initial)
    entries.push({ title: 'Issue of the bonds', lines: lines([{ account: 'Cash', debit: c(r.initial), why: 'Cash received increases an asset.' },
      { account: 'Discount on Bonds Payable', debit: diff, why: 'A contra liability: investors paid less than face.' },
      { account: 'Bonds Payable', credit: c(amount), why: 'The liability is recorded at face.' },
      { account: 'Premium on Bonds Payable', credit: -diff, why: 'An adjunct liability: investors paid more than face.' }]) })
  } else if (lease) {
    const rou = c(r.rou ?? r.initial), costs = Number((i.directCosts ?? '').replace(/[,₱ ]/g, '')) || 0, incentives = Number((i.incentives ?? '').replace(/[,₱ ]/g, '')) || 0
    entries.push({ title: 'Commencement of the lease', lines: lines([{ account: 'Right-of-Use Asset', debit: rou, why: 'The lessee gains the right to use the asset.' },
      { account: 'Cash', debit: c(incentives), why: 'Incentive received from the lessor.' },
      { account: 'Lease Liability', credit: c(r.initial), why: 'The obligation to pay increases a liability.' },
      { account: 'Cash', credit: c(costs), why: 'Initial direct costs paid are part of the asset.' }]) })
  } else {
    entries.push({ title: 'Borrowing (assumes cash received, net method)', lines: lines([{ account: 'Cash', debit: c(r.initial), why: 'Cash received increases an asset.' },
      { account: name, credit: c(r.initial), why: 'The liability increases, at its present value.' }]) })
  }
  const x = first, change = c(x.principal)
  entries.push({ title: `Payment for period ${x.period}`, lines: lines(bond ? [
    { account: 'Interest Expense', debit: c(x.interest), why: 'Expense for the period increases.' },
    { account: 'Premium on Bonds Payable', debit: -change, why: 'The premium is reduced.' },
    { account: 'Discount on Bonds Payable', credit: change, why: 'The discount is amortized, raising carrying amount.' },
    { account: 'Cash', credit: c(x.cash), why: 'The coupon is paid.' }] : [
    { account: 'Interest Expense', debit: c(x.interest), why: 'Expense for the time that has passed.' },
    { account: name, debit: change, why: 'The part of the payment that settles the liability.' },
    { account: 'Cash', credit: c(x.cash), why: 'Cash paid decreases an asset.' },
    { account: name, credit: -change, why: 'Unpaid interest is added to the liability.' }]) })
  if (bond) entries.push({ title: 'Repayment at maturity (not in the schedule’s cash column)', lines: lines([{ account: 'Bonds Payable', debit: c(amount), why: 'The liability is settled.' }, { account: 'Cash', credit: c(amount), why: 'Face value is paid.' }]) })
  if (lease) {
    const life = i.usefulLife.trim() ? Number(i.usefulLife) : Number(i.years), dep = c((r.rou ?? r.initial) / life)
    entries.push({ title: 'Annual depreciation of the right-of-use asset', lines: lines([{ account: 'Depreciation Expense', debit: dep, why: 'The asset’s use is expensed.' }, { account: 'Accumulated Depreciation—Right-of-Use Asset', credit: dep, why: 'A contra asset increases.' }]) })
  }
  return {
    concept: lease ? 'PFRS 16: a lessee recognizes a right-of-use asset and a lease liability at the present value of the lease payments.'
      : 'Amortized cost using the effective interest method' + (bond && i.method === 'straight' ? ' (you chose straight-line, which is acceptable only when it is not materially different).' : '.'),
    formulas, steps,
    answer: `Initial carrying amount ${peso(r.initial)}; total interest ${peso(r.rows.reduce((s, q) => s + q.interest, 0))}; ending balance ${peso(last.ending)}.`,
    treatment: 'Interest expense follows the carrying amount and time. Cash paid follows the contract. The difference changes the carrying amount.',
    entries,
    reminders: [...(lease ? ['Restoration costs, variable payments, purchase options and lease modifications are not covered.'] : bond ? ['Assumes issue on an interest date with no issue costs.'] : ['Assumes no transaction costs or fees.']),
      'Year-end accruals between payment dates are not shown.', 'Use the periodic rate and number of periods, not the annual figures.'],
  }
}

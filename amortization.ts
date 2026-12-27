export type Kind = 'loan' | 'bond' | 'lease'
export interface Inputs {
  kind: Kind; amount: string; stated: string; market: string; years: string; perYear: string; timing: 'end' | 'begin'
  start: string; rounding: 'cents' | 'unrounded'; method: 'effective' | 'straight'; payment: string; usefulLife: string
}
export interface Row { period: number; date: string; beginning: number; cash: number; interest: number; principal: number; ending: number }
export interface Result { initial: number; rows: Row[]; notes: string[]; reconciled: boolean }

export const round2 = (n: number) => Math.round((n + Math.sign(n) * 1e-9) * 100) / 100
export const money = (n: number) => n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** Keeps the day of month, clamped to the month's end (Jan 31 + 1 month = Feb 28). */
export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split('-').map(Number)
  const last = new Date(y, m - 1 + months + 1, 0, 12)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${last.getFullYear()}-${p(last.getMonth() + 1)}-${p(Math.min(d, last.getDate()))}`
}
/** Present value of n payments of 1 */
const annuity = (r: number, n: number, due: boolean) => (r === 0 ? n : (1 - (1 + r) ** -n) / r) * (due ? 1 + r : 1)

export function amortize(i: Inputs): Result {
  const num = (v: string, name: string) => {
    const n = Number(v.replace(/[,₱ ]/g, ''))
    if (!v.trim() || !Number.isFinite(n) || n < 0) throw new Error(`Enter a valid ${name}.`)
    return n
  }
  const bond = i.kind === 'bond', lease = i.kind === 'lease'
  const amount = num(i.amount, lease ? 'lease payment' : bond ? 'face amount' : 'principal')
  if (!amount) throw new Error('The amount must be more than zero.')
  const m = Number(i.perYear), years = num(i.years, 'term'), n = Math.round(years * m)
  if (n < 1 || n > 600 || Math.abs(years * m - n) > 1e-6) throw new Error('The term must give a whole number of periods, from 1 to 600.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.start)) throw new Error('Choose a start date.')
  const stated = lease ? 0 : num(i.stated, 'stated rate') / 100 / m
  const r = i.market.trim() ? num(i.market, lease ? 'discount rate' : 'market rate') / 100 / m : stated
  if (lease && !i.market.trim()) throw new Error('Enter the discount rate.')
  const due = !bond && i.timing === 'begin'
  const fix = i.rounding === 'cents' ? round2 : (x: number) => x
  const notes = [`Periods: ${years} years × ${m} = ${n}`, `Periodic effective rate: ${(r * 100).toFixed(6)}%`]

  let payment: number, initial: number
  if (bond) {
    payment = fix(amount * stated)
    initial = fix(payment * annuity(r, n, false) + amount * (1 + r) ** -n)
    notes.push(`Coupon = face × periodic stated rate = ${money(payment)}`, `Price = coupon × PV of annuity + face × PV of 1 = ${money(initial)}`,
      initial < amount ? `Discount = ${money(amount - initial)}` : initial > amount ? `Premium = ${money(initial - amount)}` : 'Issued at face')
  } else if (lease) {
    payment = fix(amount)
    initial = fix(payment * annuity(r, n, due))
    notes.push(`Lease liability = payment × PV of ${due ? 'annuity due' : 'ordinary annuity'} = ${money(initial)}`)
  } else {
    // Cash flows come from the contract (stated rate); carrying amount discounts them at the market rate.
    const custom = i.payment.trim() ? fix(num(i.payment, 'custom payment')) : 0
    payment = custom || fix(amount / annuity(stated, n, due))
    notes.push(custom ? `Custom payment per period = ${money(payment)}` : `Payment = principal ÷ PV of annuity at the stated rate = ${money(payment)}`)
    initial = amount
    if (r !== stated) {
      let balance = amount, pv = 0
      for (let k = 1; k <= n && balance > 0.005; k++) {
        const interest = due && k === 1 ? 0 : fix(balance * stated)
        const cash = k === n ? balance + interest : Math.min(payment, balance + interest)
        pv += cash * (1 + r) ** -(due ? k - 1 : k); balance = fix(balance + interest - cash)
      }
      initial = fix(pv)
      notes.push(`Carrying amount = PV of contract payments at the market rate = ${money(initial)}`)
    }
  }

  // For a loan at a market rate, contract cash flows are worked out alongside the carrying amount.
  let contract = amount
  const rows: Row[] = []
  let balance = initial
  for (let k = 1; k <= n; k++) {
    const last = k === n
    const date = addMonths(i.start, (due ? k - 1 : k) * (12 / m))
    let interest = due && k === 1 ? 0 : fix(balance * r)
    let cash: number, principal: number
    if (bond) {
      cash = payment
      if (i.method === 'straight') interest = fix(cash + fix((amount - initial) / n))
      if (last) interest = fix(cash + (amount - balance))
      principal = fix(interest - cash)   // change in carrying amount
    } else {
      let finish = last
      if (lease) cash = payment
      else {
        const contractInterest = due && k === 1 ? 0 : fix(contract * stated)
        finish = last || payment >= contract + contractInterest - 0.005
        if (!finish && payment < contractInterest - 0.005) throw new Error('The payment does not cover the interest. Increase it.')
        cash = finish ? fix(contract + contractInterest) : payment
        contract = fix(contract + contractInterest - cash)
      }
      if (finish) { principal = balance; interest = fix(cash - balance) }
      else principal = fix(cash - interest)
    }
    const ending = fix(bond ? balance + principal : balance - principal)
    rows.push({ period: k, date, beginning: balance, cash, interest, principal, ending })
    balance = ending
    if (!bond && Math.abs(balance) < 0.005) break
  }
  if (bond) notes.push(i.method === 'straight' ? 'Interest = coupon ± equal discount or premium amortization (straight-line)' : 'Interest = carrying amount × periodic market rate (effective interest)')
  if (lease) {
    const life = i.usefulLife.trim() ? num(i.usefulLife, 'depreciation period') : years
    if (!life) throw new Error('The depreciation period must be more than zero.')
    notes.push(`Right-of-use asset at start = ${money(initial)} (assumes no direct costs, incentives or restoration)`,
      `Straight-line depreciation = ${money(initial)} ÷ ${life} years = ${money(fix(initial / life))} a year, zero residual value`)
  }
  const end = rows[rows.length - 1].ending
  const moved = rows.reduce((s, x) => s + x.principal, 0)
  const reconciled = bond ? Math.abs(end - amount) < 0.01 && Math.abs(initial + moved - amount) < 0.01 : Math.abs(end) < 0.01 && Math.abs(moved - initial) < 0.01
  return { initial, rows, notes, reconciled }
}
export const headers = (kind: Kind) => ['Period', 'Date', 'Beginning Balance', 'Cash Payment', 'Interest Expense', kind === 'bond' ? 'Amortization' : 'Principal', 'Ending Balance']
export const cells = (r: Row) => [r.period, r.date, round2(r.beginning), round2(r.cash), round2(r.interest), round2(r.principal), round2(r.ending)]

import { money, round2 } from './amortization'
import { num, type Tool, type Values } from './toolkit'

const peso = (n: number) => `₱${money(n)}`
export function depreciate(v: Values) {
  const method = v.method, cost = num(v.cost, 'cost'), units = method === 'units'
  let residual = num(v.residual || '0', 'residual value'), life = units ? 0 : num(v.life, 'useful life'), total = units ? num(v.totalUnits, 'total expected units') : 0
  if (!cost || residual >= cost) throw new Error('Cost must be more than the residual value.')
  if (!units && (!Number.isInteger(life) || life < 1 || life > 100)) throw new Error('Useful life must be a whole number of years from 1 to 100.')
  const used = units ? (v.unitsPerYear ?? '').split(/[\s;]+/).filter(Boolean).map(u => num(u, 'units for a year')) : []
  if (units && (!total || !used.length)) throw new Error('Enter total units and the units used each year, separated by spaces.')
  const changeYear = v.changeYear?.trim() ? num(v.changeYear, 'year of change') : 0
  if (changeYear && (!Number.isInteger(changeYear) || changeYear < 2 || changeYear > (units ? used.length : life))) throw new Error('The change must take effect in a year after the first and within the schedule.')
  const rows: { year: number; beginning: number; expense: number; accumulated: number; ending: number; note: string }[] = []
  let carrying = cost, accumulated = 0, from = 1, base = cost, span = life, rate = total ? (cost - residual) / total : 0
  const count = () => units ? used.length : from - 1 + span
  for (let y = 1; y <= count(); y++) {
    if (y === changeYear) {   // Change in estimate: applied to this and later years only.
      residual = v.newResidual?.trim() ? num(v.newResidual, 'new residual value') : residual
      if (residual > carrying) throw new Error('The new residual value is above the carrying amount, so depreciation would stop. That case is not supported.')
      from = y; base = carrying
      if (units) { total = num(v.newUnits, 'remaining expected units'); if (!total) throw new Error('Remaining units must be more than zero.'); rate = (carrying - residual) / total }
      else { span = num(v.newLife, 'remaining useful life'); if (!Number.isInteger(span) || span < 1 || span > 100) throw new Error('Remaining life must be a whole number of years.') }
    }
    const last = !units && y === count(), index = y - from + 1
    let expense = method === 'sl' ? (base - residual) / span : method === 'ddb' ? carrying * (2 / span)
      : method === 'syd' ? (base - residual) * (span - index + 1) / (span * (span + 1) / 2) : used[y - 1] * rate
    expense = round2(expense)
    if (last || expense > carrying - residual) expense = round2(carrying - residual)
    accumulated = round2(accumulated + expense)
    const ending = round2(cost - accumulated)
    const note = units ? `${used[y - 1]} units × ${peso(rate)}` : method === 'sl' ? `(${peso(base)} − ${peso(residual)}) ÷ ${span}` : method === 'ddb' ? `${peso(carrying)} × 2/${span}${last ? ', adjusted to residual value' : ''}` : `(${peso(base)} − ${peso(residual)}) × ${span - index + 1}/${span * (span + 1) / 2}`
    rows.push({ year: y, beginning: carrying, expense, accumulated, ending, note })
    carrying = ending
  }
  return { rows, cost, residual }
}
const names: Record<string, string> = { sl: 'Straight-line', ddb: 'Double-declining balance', syd: 'Sum-of-the-years’-digits', units: 'Units of production' }
export const depreciationTool: Tool = {
  id: 'depreciation', name: 'Depreciation',
  defaults: { method: 'sl', cost: '', residual: '', life: '', totalUnits: '', unitsPerYear: '', changeYear: '', newLife: '', newUnits: '', newResidual: '' },
  fields: [
    { key: 'method', label: 'Method', options: Object.entries(names) }, { key: 'cost', label: 'Cost' }, { key: 'residual', label: 'Residual value' },
    { key: 'life', label: 'Useful life (years)', show: v => v.method !== 'units' },
    { key: 'totalUnits', label: 'Total expected units', show: v => v.method === 'units' },
    { key: 'unitsPerYear', label: 'Units used each year, separated by spaces', show: v => v.method === 'units' },
    { key: 'changeYear', label: 'Change in estimate from year (optional)' },
    { key: 'newLife', label: 'Remaining useful life from that year', show: v => !!v.changeYear && v.method !== 'units' },
    { key: 'newUnits', label: 'Remaining expected units from that year', show: v => !!v.changeYear && v.method === 'units' },
    { key: 'newResidual', label: 'New residual value (blank if unchanged)', show: v => !!v.changeYear },
  ],
  ready: v => !!v.cost.trim() && !!(v.method === 'units' ? v.totalUnits.trim() && v.unitsPerYear.trim() : v.life.trim()),
  compute(v) {
    const d = depreciate(v), first = d.rows[0], changed = v.changeYear ? d.rows[Number(v.changeYear) - 1] : undefined
    const entry = (r: typeof first) => ({ title: `Year ${r.year} depreciation`, lines: [{ account: 'Depreciation Expense', debit: r.expense, why: 'The period’s use of the asset is an expense.' },
      { account: 'Accumulated Depreciation', credit: r.expense, why: 'A contra asset that lowers the carrying amount.' }] })
    const formula = v.method === 'sl' ? '(Cost − Residual value) ÷ Useful life' : v.method === 'ddb' ? 'Beginning carrying amount × 2 ÷ Useful life' : v.method === 'syd' ? '(Cost − Residual value) × Remaining life ÷ SYD, where SYD = n(n + 1) ÷ 2' : 'Units used × [(Cost − Residual value) ÷ Total units]'
    return {
      summary: [['Year 1 depreciation', peso(first.expense)], ['Total depreciation', peso(d.rows[d.rows.length - 1].accumulated)], ['Final carrying amount', peso(d.rows[d.rows.length - 1].ending)]],
      columns: ['Period', 'Beginning Carrying Amount', 'Depreciation', 'Accumulated', 'Ending Carrying Amount'],
      rows: d.rows.map(r => [r.year, r.beginning, r.expense, r.accumulated, r.ending]),
      warnings: v.method === 'units' && d.rows[d.rows.length - 1].ending > d.residual ? ['The units entered do not yet use up the depreciable amount.'] : [],
      explanation: {
        concept: 'PAS 16: the depreciable amount is allocated systematically over the asset’s useful life, reflecting how its benefits are used.',
        formulas: [{ name: names[v.method], formula, variables: 'Depreciable amount = cost − residual value', substitution: first.note, result: peso(first.expense) }],
        steps: d.rows.map(r => `Year ${r.year}: ${r.note} → ${peso(r.expense)}; carrying amount ${peso(r.ending)}.`),
        answer: `Year 1 depreciation is ${peso(first.expense)}.`,
        treatment: changed ? 'A change in estimate is applied prospectively (PAS 8): earlier years are not restated.' : 'Depreciation is recognized each period as an expense.',
        entries: [entry(first), ...(changed ? [entry(changed)] : [])],
        reminders: ['Assumes full years: no partial-year convention.', ...(v.method === 'ddb' ? ['Residual value is ignored in the rate but limits depreciation. No switch to straight-line; the last year adjusts to residual value.'] : []), 'Impairment and revaluation are not covered.'],
      },
    }
  },
}

// Tool-independent view of a saved calculation. No UI or database imports.
import { headers, type Kind, type Result } from './amortization'
import { readFlows } from './cashflow'
import { itemKinds, readItems } from './bankrec'
import { ratioLabels } from './ratios'
import type { SavedSchedule } from './types'

export const toolNames: Record<string, string> = { loan: 'Note or loan amortization', bond: 'Bond amortization', lease: 'Lease liability', tvm: 'Present and future value', depreciation: 'Depreciation', cashflow: 'Irregular cash flows', ratios: 'Financial ratios', bankrec: 'Bank reconciliation', journal: 'Journal entry' }
export const inputLabels: Record<string, string> = { amount: 'Amount', stated: 'Stated rate (%)', market: 'Market or discount rate (%)', years: 'Term (years)', perYear: 'Payments per year',
  timing: 'Payment timing', start: 'Start date', rounding: 'Rounding', method: 'Method', payment: 'Custom payment', usefulLife: 'Depreciation years', price: 'Issue price', directCosts: 'Initial direct costs', incentives: 'Lease incentives', residual: 'Residual value or payment',
  solve: 'Solved for', basis: 'Measured at', pv: 'Present value', fv: 'Future value', pmt: 'Payment', value: 'Annuity value', rate: 'Annual rate (%)', cost: 'Cost', life: 'Useful life',
  totalUnits: 'Total units', unitsPerYear: 'Units per year', changeYear: 'Change from year', newLife: 'Remaining life', newUnits: 'Remaining units', newResidual: 'New residual value', principal: 'Principal', dayCount: 'Day count', flows: 'Cash flows', every: 'Months between payments', bank: 'Balance per bank', book: 'Balance per books', items: 'Reconciling items', note: 'Description', pick: 'Ratios', compare: 'Comparative' }
/** Works for records saved before v1.4.0, which have no tool or column list. */
export function viewSaved(s: SavedSchedule) {
  const tool = s.tool ?? s.inputs.kind ?? 'unknown'
  const columns = s.columns ?? (['loan', 'bond', 'lease'].includes(tool) ? headers(tool as Kind) : Object.keys(s.rows[0] ?? {}))
  return { tool, title: toolNames[tool] ?? tool, columns, rows: s.rows.map(r => columns.map(c => r[c] ?? '')),
    inputs: Object.entries(s.inputs).filter(([k, v]) => k !== 'kind' && k !== 'lines' && v !== '').map(([k, v]) => [inputLabels[k] ?? ratioLabels[k.replace('_prev', '')] ?? k, k === 'items' ? readItems(v).map(x => `${itemKinds[x.kind]?.label ?? x.kind} ${x.amount}`).join('; ') : k === 'flows' ? readFlows(v).map(f => `${f.date} ${f.type}${f.amount ? ` ${f.amount}` : ''}`).join('; ') : v] as [string, string]) }
}
export const BALLOON_FACTOR = 1.5
/** Warnings only: the schedule itself stays as calculated. Bonds repay face separately, so they are not checked. */
export function warnings(kind: Kind, r: Result, unrounded: boolean) {
  const out: string[] = []
  if (kind === 'loan' && r.rows.length > 1) {
    const regular = r.rows[0].cash, final = r.rows[r.rows.length - 1].cash
    if (final > regular * BALLOON_FACTOR + 0.005) out.push(`Balloon payment: the final payment is more than ${BALLOON_FACTOR} times the regular payment. Check that this matches the problem.`)
    if (r.rows.some(x => x.principal < -0.005 && x.cash + 0.005 < x.interest) && r.rows.some(x => x.ending > r.initial + 0.005))
      out.push('Negative amortization: some payments are below the interest, so the carrying amount rises above where it started.')
  }
  if (unrounded) out.push('Unrounded mode: rows are displayed to centavos and may not add exactly.')
  return out
}

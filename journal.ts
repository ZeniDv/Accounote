import { money } from './amortization'

export type Class = 'asset' | 'contra-asset' | 'liability' | 'equity' | 'drawing' | 'revenue' | 'expense'
export interface Line { account: string; cls: Class | ''; side: 'Dr' | 'Cr'; amount: string }
export const classes: [Class, string][] = [['asset', 'Asset'], ['contra-asset', 'Contra asset'], ['liability', 'Liability'], ['equity', 'Equity'], ['drawing', 'Drawings or dividends'], ['revenue', 'Revenue'], ['expense', 'Expense']]
export const chart: Record<string, Class> = {}
const add = (cls: Class, names: string) => names.split('|').forEach(n => { chart[n] = cls })
add('asset', 'Cash|Accounts Receivable|Notes Receivable|Interest Receivable|Inventory|Supplies|Prepaid Rent|Prepaid Insurance|Land|Building|Equipment|Furniture and Fixtures')
add('contra-asset', 'Accumulated Depreciation|Allowance for Doubtful Accounts')
add('liability', 'Accounts Payable|Notes Payable|Loans Payable|Interest Payable|Salaries Payable|Utilities Payable|Dividends Payable|Unearned Revenue')
add('equity', 'Owner’s Capital|Share Capital|Share Premium|Retained Earnings|Income Summary')
add('drawing', 'Owner’s Drawings|Dividends Declared')
add('revenue', 'Sales|Service Revenue|Interest Income|Rent Income')
add('expense', 'Cost of Goods Sold|Salaries Expense|Rent Expense|Utilities Expense|Supplies Expense|Insurance Expense|Depreciation Expense|Interest Expense|Bad Debts Expense|Bank Service Charge Expense')

const num = (s: string) => Number(String(s).replace(/[,₱ ]/g, ''))
const cents = (s: string) => Math.round(num(s) * 100)
export function check(lines: Line[]) {
  const problems: string[] = []
  lines.forEach((l, i) => {
    if (!l.account.trim()) problems.push(`Line ${i + 1}: choose or type an account.`)
    if (!(cents(l.amount) > 0)) problems.push(`Line ${i + 1}: enter an amount above zero.`)
  })
  const sum = (side: 'Dr' | 'Cr') => lines.filter(l => l.side === side).reduce((s, l) => s + (cents(l.amount) || 0), 0)
  const debit = sum('Dr'), credit = sum('Cr')
  if (lines.length < 2 || !debit || !credit) problems.push('An entry needs at least one debit and one credit.')
  else if (debit !== credit) problems.push(`Debits ${money(debit / 100)} and credits ${money(credit / 100)} differ by ${money(Math.abs(debit - credit) / 100)}.`)
  return { problems, debit: debit / 100, credit: credit / 100 }
}
const normalDebit = (c: Class) => ['asset', 'drawing', 'expense'].includes(c)
/** Plain explanation of one line and where it shows up. */
export function describe(l: Line) {
  if (!l.cls) return `${l.account}: choose its classification to see the effect.`
  const up = normalDebit(l.cls) === (l.side === 'Dr')
  const statement = ['revenue', 'expense'].includes(l.cls) ? 'income statement' : l.cls === 'drawing' ? 'statement of changes in equity' : 'statement of financial position'
  const equation = l.cls === 'asset' ? `assets ${up ? 'increase' : 'decrease'}` : l.cls === 'contra-asset' ? `net assets ${up ? 'decrease' : 'increase'}` : l.cls === 'liability' ? `liabilities ${up ? 'increase' : 'decrease'}`
    : l.cls === 'equity' || l.cls === 'revenue' ? `equity ${up ? 'increases' : 'decreases'}` : `equity ${up ? 'decreases' : 'increases'}`
  return `${l.side === 'Dr' ? 'Debit' : 'Credit'} ${l.account} (${classes.find(c => c[0] === l.cls)![1].toLowerCase()}): it ${up ? 'increases' : 'decreases'}, so ${equation}. Shown on the ${statement}.`
}
export interface Question { key: string; label: string; options?: string[] }
export interface Template { id: string; group: string; name: string; questions: Question[]; assume: string; build: (a: Record<string, string>) => [string, 'Dr' | 'Cr', number][] }
const amt = (label = 'Amount', key = 'amount'): Question => ({ key, label })
const pay: Question = { key: 'how', label: 'How was it settled?', options: ['Cash', 'On account'] }
const t = (id: string, group: string, name: string, questions: Question[], assume: string, build: Template['build']): Template => ({ id, group, name, questions, assume, build })
export const templates: Template[] = [
  t('invest', 'Financing', 'Owner invests cash', [amt()], 'Sole proprietorship.', a => [['Cash', 'Dr', num(a.amount)], ['Owner’s Capital', 'Cr', num(a.amount)]]),
  t('borrow', 'Financing', 'Borrow money on a note', [amt()], 'Cash received equals face; no fees.', a => [['Cash', 'Dr', num(a.amount)], ['Notes Payable', 'Cr', num(a.amount)]]),
  t('repay', 'Financing', 'Pay a loan with interest', [amt('Principal paid', 'principal'), amt('Interest paid (not previously accrued)', 'interest')], 'Interest was not accrued earlier.', a => [['Notes Payable', 'Dr', num(a.principal)], ['Interest Expense', 'Dr', num(a.interest)], ['Cash', 'Cr', num(a.principal) + num(a.interest)]]),
  t('withdraw', 'Financing', 'Owner withdraws cash', [amt()], 'Sole proprietorship.', a => [['Owner’s Drawings', 'Dr', num(a.amount)], ['Cash', 'Cr', num(a.amount)]]),
  t('declare', 'Financing', 'Declare a cash dividend', [amt()], 'Corporation; declaration date.', a => [['Dividends Declared', 'Dr', num(a.amount)], ['Dividends Payable', 'Cr', num(a.amount)]]),
  t('buy', 'Operating', 'Buy an asset', [{ key: 'what', label: 'What was bought?', options: ['Inventory', 'Supplies', 'Equipment', 'Furniture and Fixtures', 'Land', 'Building'] }, amt('Cost'), pay], 'Inventory uses the perpetual system; VAT ignored.', a => [[a.what, 'Dr', num(a.amount)], [a.how === 'Cash' ? 'Cash' : 'Accounts Payable', 'Cr', num(a.amount)]]),
  t('sell', 'Operating', 'Sell goods', [amt('Selling price'), amt('Cost of the goods', 'cost'), pay], 'Perpetual inventory; VAT ignored.', a => [[a.how === 'Cash' ? 'Cash' : 'Accounts Receivable', 'Dr', num(a.amount)], ['Sales', 'Cr', num(a.amount)], ['Cost of Goods Sold', 'Dr', num(a.cost)], ['Inventory', 'Cr', num(a.cost)]]),
  t('service', 'Operating', 'Perform a service', [amt(), pay], 'Service completed; VAT ignored.', a => [[a.how === 'Cash' ? 'Cash' : 'Accounts Receivable', 'Dr', num(a.amount)], ['Service Revenue', 'Cr', num(a.amount)]]),
  t('expense', 'Operating', 'Record an expense', [{ key: 'what', label: 'Which expense?', options: ['Salaries', 'Rent', 'Utilities'] }, amt(), pay], 'Relates to the current period; withholding tax ignored.', a => [[`${a.what} Expense`, 'Dr', num(a.amount)], [a.how === 'Cash' ? 'Cash' : a.what === 'Rent' ? 'Accounts Payable' : `${a.what} Payable`, 'Cr', num(a.amount)]]),
  t('collect', 'Operating', 'Collect a receivable', [amt()], 'No discount.', a => [['Cash', 'Dr', num(a.amount)], ['Accounts Receivable', 'Cr', num(a.amount)]]),
  t('payap', 'Operating', 'Pay a supplier', [amt()], 'No discount.', a => [['Accounts Payable', 'Dr', num(a.amount)], ['Cash', 'Cr', num(a.amount)]]),
  t('prepay', 'Operating', 'Pay in advance', [{ key: 'what', label: 'Paid for?', options: ['Rent', 'Insurance'] }, amt()], 'Asset method.', a => [[`Prepaid ${a.what}`, 'Dr', num(a.amount)], ['Cash', 'Cr', num(a.amount)]]),
  t('advance', 'Operating', 'Receive payment before service', [amt()], 'Liability method.', a => [['Cash', 'Dr', num(a.amount)], ['Unearned Revenue', 'Cr', num(a.amount)]]),
  t('expired', 'Adjusting', 'Prepayment expired', [{ key: 'what', label: 'Which prepayment?', options: ['Rent', 'Insurance'] }, amt('Portion used')], 'Originally recorded as an asset.', a => [[`${a.what} Expense`, 'Dr', num(a.amount)], [`Prepaid ${a.what}`, 'Cr', num(a.amount)]]),
  t('earned', 'Adjusting', 'Unearned revenue now earned', [amt('Portion earned')], 'Originally recorded as a liability.', a => [['Unearned Revenue', 'Dr', num(a.amount)], ['Service Revenue', 'Cr', num(a.amount)]]),
  t('depn', 'Adjusting', 'Record depreciation', [amt('Depreciation for the period')], '', a => [['Depreciation Expense', 'Dr', num(a.amount)], ['Accumulated Depreciation', 'Cr', num(a.amount)]]),
  t('accrueInt', 'Adjusting', 'Accrue interest expense', [amt()], 'Interest incurred but unpaid.', a => [['Interest Expense', 'Dr', num(a.amount)], ['Interest Payable', 'Cr', num(a.amount)]]),
  t('accrueSal', 'Adjusting', 'Accrue salaries', [amt()], 'Earned but unpaid.', a => [['Salaries Expense', 'Dr', num(a.amount)], ['Salaries Payable', 'Cr', num(a.amount)]]),
  t('bad', 'Adjusting', 'Provide for doubtful accounts', [amt('Additional expense needed')], 'Allowance method.', a => [['Bad Debts Expense', 'Dr', num(a.amount)], ['Allowance for Doubtful Accounts', 'Cr', num(a.amount)]]),
  t('closeRev', 'Closing and reversing', 'Close a revenue account', [{ key: 'what', label: 'Revenue account', options: ['Sales', 'Service Revenue', 'Interest Income', 'Rent Income'] }, amt('Account balance')], 'Normal credit balance.', a => [[a.what, 'Dr', num(a.amount)], ['Income Summary', 'Cr', num(a.amount)]]),
  t('closeExp', 'Closing and reversing', 'Close an expense account', [{ key: 'what', label: 'Expense account', options: ['Salaries Expense', 'Rent Expense', 'Utilities Expense', 'Depreciation Expense', 'Interest Expense', 'Cost of Goods Sold'] }, amt('Account balance')], 'Normal debit balance.', a => [['Income Summary', 'Dr', num(a.amount)], [a.what, 'Cr', num(a.amount)]]),
  t('reverse', 'Closing and reversing', 'Reverse accrued salaries', [amt('Amount accrued last period')], 'Reversing entry on the first day of the new period.', a => [['Salaries Payable', 'Dr', num(a.amount)], ['Salaries Expense', 'Cr', num(a.amount)]]),
]
export function generate(id: string, answers: Record<string, string>): Line[] {
  const x = templates.find(t => t.id === id)!
  const filled: Record<string, string> = {}
  for (const q of x.questions) {
    filled[q.key] = answers[q.key] || q.options?.[0] || ''
    if (!q.options && !(num(filled[q.key]) > 0)) throw new Error(`Answer: ${q.label}.`)
  }
  return x.build(filled).map(([account, side, amount]) => ({ account, side, cls: chart[account] ?? '', amount: String(amount) }))
}
export const exercises: { id: string; text: string; template: string; answers: Record<string, string> }[] = [
  ['e1', 'The owner invested ₱200,000 cash in the business.', 'invest', { amount: '200000' }],
  ['e2', 'Bought equipment for ₱45,000 on account.', 'buy', { what: 'Equipment', amount: '45000', how: 'On account' }],
  ['e3', 'Performed services worth ₱18,000 on account.', 'service', { amount: '18000', how: 'On account' }],
  ['e4', 'Sold goods costing ₱12,000 for ₱20,000 cash. The business uses the perpetual system.', 'sell', { amount: '20000', cost: '12000', how: 'Cash' }],
  ['e5', 'Paid ₱24,000 for one year of insurance in advance (asset method).', 'prepay', { what: 'Insurance', amount: '24000' }],
  ['e6', 'At month end, ₱2,000 of that prepaid insurance has expired.', 'expired', { what: 'Insurance', amount: '2000' }],
  ['e7', 'Salaries of ₱9,500 were earned by employees but not yet paid at year end.', 'accrueSal', { amount: '9500' }],
  ['e8', 'Paid a ₱50,000 note plus ₱2,500 interest not previously accrued.', 'repay', { principal: '50000', interest: '2500' }],
  ['e9', 'Received ₱30,000 for services to be performed next month (liability method).', 'advance', { amount: '30000' }],
  ['e10', 'The allowance for doubtful accounts needs an additional ₱3,200.', 'bad', { amount: '3200' }],
  ['e11', 'Recorded depreciation of ₱7,500 for the period.', 'depn', { amount: '7500' }],
  ['e12', 'Close the Service Revenue balance of ₱88,000.', 'closeRev', { what: 'Service Revenue', amount: '88000' }],
].map(([id, text, template, answers]) => ({ id, text, template, answers }) as { id: string; text: string; template: string; answers: Record<string, string> })
/** Compares by account, after combining repeated lines. */
export function compare(mine: Line[], expected: Line[]) {
  const total = (list: Line[]) => {
    const m = new Map<string, { name: string; value: number }>()
    for (const l of list) { const k = l.account.trim().toLowerCase(); if (k) m.set(k, { name: l.account.trim(), value: (m.get(k)?.value ?? 0) + (l.side === 'Dr' ? 1 : -1) * (cents(l.amount) || 0) }) }
    return m
  }
  const a = total(mine), b = total(expected), feedback: string[] = []
  for (const [k, e] of b) {
    const got = a.get(k), side = e.value > 0 ? 'debit' : 'credit'
    if (!got) feedback.push(`Missing: ${side} ${e.name} ${money(Math.abs(e.value) / 100)}. It is a ${chart[e.name]?.replace('-', ' ') ?? 'relevant'} account.`)
    else if (got.value === -e.value) feedback.push(`Wrong direction: ${e.name} should be a ${side}.`)
    else if (got.value !== e.value) feedback.push(`Check ${e.name}: expected a ${side} of ${money(Math.abs(e.value) / 100)}.`)
  }
  for (const [k, g] of a) if (!b.has(k)) feedback.push(`Not needed: ${g.name}${chart[g.name] ? ` (${chart[g.name].replace('-', ' ')})` : ''}.`)
  return { correct: !feedback.length && !check(mine).problems.length, feedback }
}

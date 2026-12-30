import { money } from './amortization'
import type { Field, Tool, Values } from './toolkit'

const labels: Record<string, string> = { cash: 'Cash and equivalents', securities: 'Short-term marketable securities', ar: 'Accounts receivable, ending', arBeg: 'Accounts receivable, beginning',
  inventory: 'Inventory, ending', inventoryBeg: 'Inventory, beginning', ca: 'Total current assets', fixed: 'Fixed assets (net), ending', fixedBeg: 'Fixed assets, beginning',
  assets: 'Total assets, ending', assetsBeg: 'Total assets, beginning', cl: 'Total current liabilities', liabilities: 'Total liabilities', ap: 'Accounts payable, ending', apBeg: 'Accounts payable, beginning',
  equity: 'Total equity, ending', equityBeg: 'Total equity, beginning', prefEquity: 'Preferred equity (blank if none)', sales: 'Net sales', creditSales: 'Net credit sales', cogs: 'Cost of goods sold', purchases: 'Net purchases',
  ebit: 'Operating income (EBIT)', interest: 'Interest expense', netIncome: 'Net income', noi: 'Net operating income for debt service', debtService: 'Total debt service (principal + interest)',
  prefDiv: 'Preferred dividends (blank if none)', commonDiv: 'Ordinary dividends declared', weighted: 'Weighted-average ordinary shares', shares: 'Ordinary shares outstanding', price: 'Market price per share' }
export const ratioLabels = labels

type Get = (k: string) => number
interface Ratio { id: string; group: string; name: string; needs: string[]; optional?: string[]; unit: 'x' | '%' | '₱' | 'days'; purpose: string; formula: string; limit: string
  calc: (g: Get) => [number, number] | [number]; sub: (p: (k: string) => string) => string; read: string }
const r = (id: string, group: string, name: string, needs: string, unit: Ratio['unit'], formula: string, calc: Ratio['calc'], sub: Ratio['sub'], purpose: string, read: string, limit: string, optional = ''): Ratio =>
  ({ id, group, name, needs: needs.split(' '), optional: optional.split(' ').filter(Boolean), unit, formula, calc, sub, purpose, read, limit })
const L = 'Liquidity', S = 'Solvency', P = 'Profitability', A = 'Activity', M = 'Market'
export const ratios: Ratio[] = [
  r('current', L, 'Current ratio', 'ca cl', 'x', 'Current assets ÷ Current liabilities', g => [g('ca'), g('cl')], p => `${p('ca')} ÷ ${p('cl')}`, 'Ability to cover short-term debts.', 'Shows current assets per ₱1 of current liabilities. Very high can mean idle assets.', 'Ignores how quickly assets become cash.'),
  r('quick', L, 'Quick (acid-test) ratio', 'cash ar cl', 'x', '(Cash + Securities + Receivables) ÷ Current liabilities', g => [g('cash') + g('securities') + g('ar'), g('cl')], p => `(${p('cash')} + ${p('securities')} + ${p('ar')}) ÷ ${p('cl')}`, 'Liquidity without inventory or prepayments.', 'Below 1 means quick assets do not cover current liabilities.', 'Assumes receivables are collectible.', 'securities'),
  r('cashRatio', L, 'Cash ratio', 'cash cl', 'x', '(Cash + Securities) ÷ Current liabilities', g => [g('cash') + g('securities'), g('cl')], p => `(${p('cash')} + ${p('securities')}) ÷ ${p('cl')}`, 'Immediate paying ability.', 'A low figure is common; compare with the industry.', 'Very conservative.', 'securities'),
  r('wc', L, 'Working capital', 'ca cl', '₱', 'Current assets − Current liabilities', g => [g('ca') - g('cl')], p => `${p('ca')} − ${p('cl')}`, 'Cushion of short-term resources.', 'Negative means current liabilities exceed current assets.', 'A peso amount, so it is hard to compare across sizes.'),
  r('de', S, 'Debt-to-equity ratio', 'liabilities equity', 'x', 'Total liabilities ÷ Total equity', g => [g('liabilities'), g('equity')], p => `${p('liabilities')} ÷ ${p('equity')}`, 'Creditor versus owner financing.', 'Higher means more leverage and more risk, which may or may not pay off.', 'Definitions of debt vary; check your problem.'),
  r('debt', S, 'Debt ratio', 'liabilities assets', '%', 'Total liabilities ÷ Total assets', g => [g('liabilities'), g('assets')], p => `${p('liabilities')} ÷ ${p('assets')}`, 'Share of assets financed by creditors.', 'Higher means heavier reliance on debt.', 'Book values, not market values.'),
  r('equityRatio', S, 'Equity ratio', 'equity assets', '%', 'Total equity ÷ Total assets', g => [g('equity'), g('assets')], p => `${p('equity')} ÷ ${p('assets')}`, 'Share of assets financed by owners.', 'With the debt ratio it totals 100%.', 'Book values.'),
  r('tie', S, 'Times interest earned', 'ebit interest', 'x', 'EBIT ÷ Interest expense', g => [g('ebit'), g('interest')], p => `${p('ebit')} ÷ ${p('interest')}`, 'Ability to cover interest from operations.', 'Below 1 means operating income does not cover interest.', 'Uses accrual income, not cash.'),
  r('dscr', S, 'Debt service coverage ratio', 'noi debtService', 'x', 'Net operating income ÷ Total debt service', g => [g('noi'), g('debtService')], p => `${p('noi')} ÷ ${p('debtService')}`, 'Ability to pay principal and interest.', 'Below 1 means income does not cover debt payments.', 'Lenders define the numerator differently.'),
  r('gpm', P, 'Gross profit margin', 'sales cogs', '%', '(Net sales − COGS) ÷ Net sales', g => [g('sales') - g('cogs'), g('sales')], p => `(${p('sales')} − ${p('cogs')}) ÷ ${p('sales')}`, 'Profit left after cost of goods.', 'Depends heavily on industry and pricing.', 'Ignores operating costs.'),
  r('opm', P, 'Operating profit margin', 'ebit sales', '%', 'Operating income ÷ Net sales', g => [g('ebit'), g('sales')], p => `${p('ebit')} ÷ ${p('sales')}`, 'Profit from operations per peso of sales.', 'Shows cost control before financing and tax.', 'Classification of items affects it.'),
  r('npm', P, 'Net profit margin', 'netIncome sales', '%', 'Net income ÷ Net sales', g => [g('netIncome'), g('sales')], p => `${p('netIncome')} ÷ ${p('sales')}`, 'Profit per peso of sales.', 'Negative means a net loss.', 'One-off items can distort it.'),
  r('roa', P, 'Return on assets', 'netIncome assets', '%', 'Net income ÷ Average total assets', g => [g('netIncome'), g('avg:assets')], p => `${p('netIncome')} ÷ ${p('avg:assets')}`, 'Profit generated by assets.', 'Compare with similar businesses.', 'Some texts add back after-tax interest.', 'assetsBeg'),
  r('roe', P, 'Return on equity', 'netIncome equity', '%', '(Net income − Preferred dividends) ÷ Average ordinary equity', g => [g('netIncome') - g('prefDiv'), g('avg:equity') - g('prefEquity')], p => `(${p('netIncome')} − ${p('prefDiv')}) ÷ (${p('avg:equity')} − ${p('prefEquity')})`, 'Return to ordinary owners.', 'High values can come from high debt.', 'Not meaningful with negative equity.', 'equityBeg prefDiv prefEquity'),
  r('roce', P, 'Return on capital employed', 'ebit assets cl', '%', 'EBIT ÷ (Total assets − Current liabilities)', g => [g('ebit'), g('assets') - g('cl')], p => `${p('ebit')} ÷ (${p('assets')} − ${p('cl')})`, 'Return on long-term capital.', 'Compare with the cost of capital.', 'Uses ending balances.'),
  r('invTurn', A, 'Inventory turnover', 'cogs inventory', 'x', 'COGS ÷ Average inventory', g => [g('cogs'), g('avg:inventory')], p => `${p('cogs')} ÷ ${p('avg:inventory')}`, 'How often inventory is sold.', 'Too high may mean stock-outs; too low, slow stock.', 'Seasonality affects averages.', 'inventoryBeg'),
  r('arTurn', A, 'Accounts receivable turnover', 'ar creditSales', 'x', 'Net credit sales ÷ Average receivables', g => [g('creditSales'), g('avg:ar')], p => `${p('creditSales')} ÷ ${p('avg:ar')}`, 'How often receivables are collected.', 'Higher means faster collection, possibly stricter credit.', 'Needs credit sales, not total sales.', 'arBeg'),
  r('acp', A, 'Average collection period', 'ar creditSales', 'days', '365 ÷ Receivables turnover', g => [365 * g('avg:ar'), g('creditSales')], p => `365 ÷ (${p('creditSales')} ÷ ${p('avg:ar')})`, 'Days to collect.', 'Compare with the credit terms.', 'Assumes 365 days.', 'arBeg'),
  r('apTurn', A, 'Accounts payable turnover', 'ap purchases', 'x', 'Net purchases ÷ Average payables', g => [g('purchases'), g('avg:ap')], p => `${p('purchases')} ÷ ${p('avg:ap')}`, 'How often suppliers are paid.', 'Lower can mean longer credit or payment trouble.', 'Some texts use COGS when purchases are unknown.', 'apBeg'),
  r('app', A, 'Average payment period', 'ap purchases', 'days', '365 ÷ Payables turnover', g => [365 * g('avg:ap'), g('purchases')], p => `365 ÷ (${p('purchases')} ÷ ${p('avg:ap')})`, 'Days to pay suppliers.', 'Compare with supplier terms.', 'Assumes 365 days.', 'apBeg'),
  r('tat', A, 'Total asset turnover', 'sales assets', 'x', 'Net sales ÷ Average total assets', g => [g('sales'), g('avg:assets')], p => `${p('sales')} ÷ ${p('avg:assets')}`, 'Sales generated per peso of assets.', 'Asset-heavy industries run low.', 'Asset age affects book values.', 'assetsBeg'),
  r('fat', A, 'Fixed asset turnover', 'sales fixed', 'x', 'Net sales ÷ Average fixed assets', g => [g('sales'), g('avg:fixed')], p => `${p('sales')} ÷ ${p('avg:fixed')}`, 'Sales per peso of fixed assets.', 'Old, depreciated assets can inflate it.', 'Book values.', 'fixedBeg'),
  r('eps', M, 'Basic earnings per share', 'netIncome weighted', '₱', '(Net income − Preferred dividends) ÷ Weighted-average shares', g => [g('netIncome') - g('prefDiv'), g('weighted')], p => `(${p('netIncome')} − ${p('prefDiv')}) ÷ ${p('weighted')}`, 'Earnings for each ordinary share.', 'Compare over time for the same company.', 'Does not compute weighted shares or dilution.', 'prefDiv'),
  r('pe', M, 'Price-to-earnings ratio', 'price netIncome weighted', 'x', 'Price ÷ EPS', g => [g('price'), (g('netIncome') - g('prefDiv')) / g('weighted')], p => `${p('price')} ÷ [(${p('netIncome')} − ${p('prefDiv')}) ÷ ${p('weighted')}]`, 'What the market pays per peso of earnings.', 'High may reflect growth expectations or overpricing.', 'Not meaningful when EPS is zero or negative.', 'prefDiv'),
  r('dps', M, 'Dividend per share', 'commonDiv shares', '₱', 'Ordinary dividends ÷ Shares outstanding', g => [g('commonDiv'), g('shares')], p => `${p('commonDiv')} ÷ ${p('shares')}`, 'Dividend received per share.', 'Depends on dividend policy.', 'Ignores changes in share count during the year.'),
  r('yield', M, 'Dividend yield', 'commonDiv shares price', '%', 'Dividend per share ÷ Price', g => [g('commonDiv') / g('shares'), g('price')], p => `(${p('commonDiv')} ÷ ${p('shares')}) ÷ ${p('price')}`, 'Cash return on the share price.', 'A high yield can follow a falling price.', 'Excludes price gains.'),
  r('payout', M, 'Dividend payout ratio', 'commonDiv netIncome', '%', 'Ordinary dividends ÷ (Net income − Preferred dividends)', g => [g('commonDiv'), g('netIncome') - g('prefDiv')], p => `${p('commonDiv')} ÷ (${p('netIncome')} − ${p('prefDiv')})`, 'Share of earnings paid out.', 'Above 100% pays more than the year’s earnings.', 'Not meaningful with a loss.', 'prefDiv'),
  r('bvps', M, 'Book value per share', 'equity shares', '₱', '(Equity − Preferred equity) ÷ Shares outstanding', g => [g('equity') - g('prefEquity'), g('shares')], p => `(${p('equity')} − ${p('prefEquity')}) ÷ ${p('shares')}`, 'Net assets per ordinary share.', 'Historical values, not market worth.', 'Ignores preferred dividends in arrears.', 'prefEquity'),
  r('mb', M, 'Market-to-book ratio', 'price equity shares', 'x', 'Price ÷ Book value per share', g => [g('price'), (g('equity') - g('prefEquity')) / g('shares')], p => `${p('price')} ÷ [(${p('equity')} − ${p('prefEquity')}) ÷ ${p('shares')}]`, 'Market value against book value.', 'Above 1 means the market values it above book.', 'Not meaningful with negative book value.', 'prefEquity'),
]
const zeroIfBlank = ['securities', 'prefDiv', 'prefEquity']
const parse = (s: string | undefined, name: string) => {
  const t = (s ?? '').replace(/[,₱ ]/g, '')
  if (!t) return undefined
  if (!Number.isFinite(Number(t))) throw new Error(`Enter a valid number for ${name}.`)
  return Number(t)
}
/** One ratio for one period. Returns a reason when it cannot be calculated. */
export function evaluate(x: Ratio, v: Values, suffix = '') {
  const read = (k: string) => parse(v[k + suffix], labels[k])
  const missing = x.needs.filter(k => read(k) === undefined)
  if (missing.length) return { reason: `Needs ${missing.map(k => labels[k]).join(', ')}` }
  const notes: string[] = []
  const get: Get = k => {
    if (!k.startsWith('avg:')) return read(k) ?? 0
    const key = k.slice(4), end = read(key)!, beg = suffix ? undefined : read(`${key}Beg`)
    if (beg === undefined) { notes.push(`Ending balance used for ${labels[key].split(',')[0].toLowerCase()} because no beginning balance was given.`); return end }
    return (beg + end) / 2
  }
  const out = x.calc(get)
  if (out.length === 2 && out[1] === 0) return { reason: 'The denominator is zero' }
  if (out.length === 2 && out[1] < 0 && ['de', 'roe', 'pe', 'payout', 'mb', 'roce', 'tie'].includes(x.id)) return { reason: 'The denominator is negative, so the ratio is not meaningful' }
  const value = out.length === 2 ? out[0] / out[1] : out[0]
  if (!Number.isFinite(value)) return { reason: 'It cannot be calculated from these figures' }
  const shown = x.unit === '%' ? `${(value * 100).toFixed(2)}%` : x.unit === '₱' ? `₱${money(value)}` : `${value.toFixed(2)}${x.unit === 'x' ? '×' : ' days'}`
  const show = (k: string) => { const n = get(k); return money(n) }
  return { value, shown, substitution: x.sub(show), notes: [...new Set(notes)] }
}
const groups = [L, S, P, A, M]
const chosen = (v: Values) => ratios.filter(x => v.pick === 'all' || x.group === v.pick || x.id === v.pick)
const uses = (v: Values, key: string) => chosen(v).some(x => x.needs.includes(key) || x.optional?.includes(key))
const fields: Field[] = [
  { key: 'pick', label: 'Which ratios?', options: [['all', 'All, from financial statement figures'], ...groups.map(g => [g, `${g} ratios`] as [string, string]), ...ratios.map(x => [x.id, x.name] as [string, string])] },
  { key: 'compare', label: 'Comparative prior period', options: [['no', 'No'], ['yes', 'Yes']] },
  ...Object.keys(labels).map(k => ({ key: k, label: labels[k], signed: true, show: (v: Values) => uses(v, k) })),
  ...Object.keys(labels).filter(k => !k.endsWith('Beg')).map(k => ({ key: `${k}_prev`, label: `Prior period: ${labels[k].replace(', ending', '')}`, signed: true, show: (v: Values) => v.compare === 'yes' && uses(v, k) })),
]
export const ratioTool: Tool = {
  id: 'ratios', name: 'Financial Ratios', fields,
  defaults: Object.fromEntries([['pick', 'all'], ['compare', 'no'], ...Object.keys(labels).flatMap(k => [[k, ''], [`${k}_prev`, '']])]),
  ready: v => chosen(v).some(x => x.needs.every(k => !!v[k]?.trim())),
  compute(v) {
    const two = v.compare === 'yes', list = chosen(v).map(x => ({ x, now: evaluate(x, v), before: two ? evaluate(x, v, '_prev') : undefined }))
    const done = list.filter(e => 'shown' in e.now)
    const single = list.length === 1
    if (!done.length) throw new Error(single ? `${(list[0].now as { reason: string }).reason}.` : 'No ratio can be calculated yet.')
    const change = (e: typeof list[number]) => {
      if (e.now.value === undefined || e.before?.value === undefined) return '—'
      const diff = e.now.value - e.before.value, unit = e.x.unit
      return `${diff > 0 ? '+' : ''}${unit === '%' ? `${(diff * 100).toFixed(2)} points` : unit === '₱' ? money(diff) : diff.toFixed(2)}`
    }
    return {
      summary: done.map(e => [e.x.name, e.now.shown!] as [string, string]),
      columns: two ? ['Ratio', 'Current', 'Prior', 'Change'] : [],
      rows: two ? done.map(e => [e.x.name, e.now.shown!, e.before?.shown ?? '—', change(e)]) : [],
      warnings: [...new Set(done.flatMap(e => e.now.notes ?? []))].concat(list.length > done.length && v.pick !== 'all' ? list.filter(e => !('shown' in e.now)).map(e => `${e.x.name}: ${(e.now as { reason: string }).reason}.`) : []),
      explanation: {
        concept: 'Ratios relate financial statement figures so performance and position can be compared over time and against similar businesses.',
        formulas: done.map(e => ({ name: e.x.name, formula: e.x.formula, variables: e.x.purpose, substitution: e.now.substitution!, result: e.now.shown! })),
        steps: done.map(e => `${e.x.name}: ${e.now.shown}. ${e.x.read} Limitation: ${e.x.limit}`),
        answer: `${done.length} ratio${done.length > 1 ? 's' : ''} calculated.`, treatment: 'Ratios are analysis only, so no journal entry applies.', entries: [],
        reminders: ['A higher ratio is not automatically better.', 'Compare like with like: same accounting policies, period length and industry.', ...(list.length > done.length ? [`${list.length - done.length} ratios were skipped because figures are missing or not meaningful.`] : [])],
      },
    }
  },
}

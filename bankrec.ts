import { money, round2 } from './amortization'
import type { Tool } from './toolkit'
import type { EntryLine } from './explain'

interface Kind { label: string; side: 'bank' | 'book'; sign: 1 | -1; account?: string; why: string }
const timing = 'The books already recorded it; the bank has not yet. It is a timing difference, so no entry is needed.'
export const itemKinds: Record<string, Kind> = {
  dit: { label: 'Deposit in transit', side: 'bank', sign: 1, why: timing },
  oc: { label: 'Outstanding check', side: 'bank', sign: -1, why: timing },
  bankAdd: { label: 'Bank error: add to bank', side: 'bank', sign: 1, why: 'The bank’s mistake. The bank corrects it; our books are right, so no entry.' },
  bankLess: { label: 'Bank error: deduct from bank', side: 'bank', sign: -1, why: 'The bank’s mistake. The bank corrects it; our books are right, so no entry.' },
  collection: { label: 'Collection made by the bank', side: 'book', sign: 1, account: 'Notes or Accounts Receivable', why: 'The bank collected it but we have not recorded it.' },
  deposit: { label: 'Direct deposit by a customer', side: 'book', sign: 1, account: 'Accounts Receivable', why: 'Cash arrived but is not yet in our books.' },
  interest: { label: 'Interest earned', side: 'book', sign: 1, account: 'Interest Income', why: 'The bank credited interest we have not recorded.' },
  charge: { label: 'Bank service charge', side: 'book', sign: -1, account: 'Bank Service Charge Expense', why: 'The bank deducted a fee we have not recorded.' },
  nsf: { label: 'NSF (bounced) check', side: 'book', sign: -1, account: 'Accounts Receivable', why: 'The check was not paid, so the customer still owes us.' },
  bookAdd: { label: 'Book error: add to books', side: 'book', sign: 1, account: 'Account originally affected', why: 'Our recording mistake, so our books must be corrected.' },
  bookLess: { label: 'Book error: deduct from books', side: 'book', sign: -1, account: 'Account originally affected', why: 'Our recording mistake, so our books must be corrected.' },
}
export interface Item { kind: string; amount: string; note: string }
export function readItems(json: string): Item[] { try { const x = JSON.parse(json || '[]'); return Array.isArray(x) ? x : [] } catch { return [] } }
const signed = (s: string, name: string) => { const n = Number(s.replace(/[,₱ ]/g, '')); if (!s.trim() || !Number.isFinite(n)) throw new Error(`Enter a valid ${name}.`); return n }

export function reconcile(bank: string, book: string, json: string) {
  const items = readItems(json).map((x, i) => {
    const kind = itemKinds[x.kind], amount = signed(x.amount, `amount on item ${i + 1}`)
    if (!kind || amount <= 0) throw new Error(`Item ${i + 1}: choose a type and an amount above zero.`)
    return { ...kind, amount, name: x.note.trim() || kind.label }
  })
  const start = { bank: signed(bank, 'bank statement balance'), book: signed(book, 'book balance') }
  const total = (side: 'bank' | 'book') => round2(items.filter(x => x.side === side).reduce((s, x) => s + x.sign * x.amount, start[side]))
  const adjustedBank = total('bank'), adjustedBook = total('book')
  return { items, start, adjustedBank, adjustedBook, difference: round2(adjustedBank - adjustedBook) }
}
const peso = (n: number) => `₱${money(n)}`
export const bankTool: Tool = {
  id: 'bankrec', name: 'Bank Reconciliation', defaults: { bank: '', book: '', items: '[]' },
  fields: [{ key: 'bank', label: 'Balance per bank statement', signed: true }, { key: 'book', label: 'Balance per books', signed: true }, { key: 'items', label: 'Reconciling items', type: 'items' }],
  ready: v => !!v.bank.trim() && !!v.book.trim(),
  compute(v) {
    const r = reconcile(v.bank, v.book, v.items)
    const section = (side: 'bank' | 'book') => [[`Balance per ${side === 'bank' ? 'bank' : 'books'}`, r.start[side]] as [string, number],
      ...r.items.filter(x => x.side === side).map(x => [`${x.sign > 0 ? 'Add' : 'Less'}: ${x.name}`, x.sign * x.amount] as [string, number]),
      [`Adjusted ${side} balance`, side === 'bank' ? r.adjustedBank : r.adjustedBook] as [string, number]]
    const agree = Math.abs(r.difference) < 0.005
    return {
      summary: [['Adjusted bank balance', peso(r.adjustedBank)], ['Adjusted book balance', peso(r.adjustedBook)], ['Difference', peso(r.difference)], ['Balances agree', agree ? 'Yes' : 'No']],
      columns: ['Item', 'Amount'], rows: [...section('bank'), ...section('book')],
      warnings: agree ? [] : [`Unresolved difference of ${peso(Math.abs(r.difference))}. Look for a missing item, a wrong amount or an item on the wrong side.`],
      explanation: {
        concept: 'A bank reconciliation brings the bank balance and the book balance to the same correct cash balance.',
        formulas: [{ name: 'Adjusted balances', formula: 'Unadjusted balance + additions − deductions', variables: 'Bank side: what the bank has not yet processed or got wrong. Book side: what we have not yet recorded or got wrong.', substitution: `Bank ${peso(r.start.bank)}; books ${peso(r.start.book)}`, result: `${peso(r.adjustedBank)} and ${peso(r.adjustedBook)}` }],
        steps: r.items.map(x => `${x.name}: ${x.side} side, ${x.sign > 0 ? 'add' : 'deduct'} ${peso(x.amount)}. ${x.why}`),
        answer: agree ? `Correct cash balance: ${peso(r.adjustedBook)}.` : `The balances do not agree; difference ${peso(r.difference)}.`,
        treatment: 'Only book-side items are journalized. Bank-side items are never entered in our books.',
        entries: r.items.filter(x => x.side === 'book').map(x => {
          const cash: EntryLine = { account: 'Cash in Bank', [x.sign > 0 ? 'debit' : 'credit']: x.amount, why: x.sign > 0 ? 'Cash increases.' : 'Cash decreases.' }
          const other: EntryLine = { account: x.account!, [x.sign > 0 ? 'credit' : 'debit']: x.amount, why: x.why }
          return { title: x.name, lines: x.sign > 0 ? [cash, other] : [other, cash] }
        }),
        reminders: ['A collection may include interest; record principal and interest separately.', 'For book errors, replace the account name with the one originally used.'],
      },
    }
  },
}

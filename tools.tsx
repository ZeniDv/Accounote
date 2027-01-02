import { useState } from 'react'
import { db } from './db'
import { openSaved } from './drafts'
import { SavedList } from './saved'
import { matches } from './search'
import { box, card, Section } from './ui'
import { useLive } from './useLive'

/** Only working tools are listed. Add an entry here when a tool is built. */
const tools = [
  { id: 'loan', category: 'Financial Mathematics', name: 'Loan and Note Amortization', about: 'Installments, custom payments, balloons and discounted notes.' },
  { id: 'tvm', category: 'Financial Mathematics', name: 'Present and Future Value', about: 'Single sums and annuities; solve for value, payment, rate or periods.' },
  { id: 'depreciation', category: 'Financial Accounting', name: 'Depreciation', about: 'Straight-line, double-declining, SYD and units, with changes in estimate.' },
  { id: 'cashflow', category: 'Financial Mathematics', name: 'Irregular Cash Flows', about: 'Uneven payments and dates, rate changes, lump sums; solve for value, payment, rate or payoff date.' },
  { id: 'ratios', category: 'Financial Statement Analysis', name: 'Financial Ratios', about: 'Liquidity, solvency, profitability, activity and market ratios.' },
  { id: 'bankrec', category: 'Financial Accounting', name: 'Bank Reconciliation', about: 'Adjusted bank and book balances with book-side entries.' },
  { id: 'journal', category: 'Financial Accounting', name: 'Journal Entry Helper', about: 'Guided entries, a manual builder and practice exercises.' },
  { id: 'testbank', category: 'Review Materials', name: 'Test Bank Maker', about: 'Check AI-made question files. Saving and documents come in later versions.' },
  { id: 'bond', category: 'Financial Accounting', name: 'Bonds Payable', about: 'Price or yield, premium or discount, and amortization.' },
  { id: 'lease', category: 'Financial Accounting', name: 'Lease Liability', about: 'PFRS 16 present value, schedule and entries.' },
]
export function ToolsPage() {
  const [q, setQ] = useState('')
  const saved = useLive(() => db.schedules.toArray()).data
  const found = tools.filter(t => matches(`${t.name} ${t.about} ${t.category}`, q))
  return <div className="space-y-4">
    <input aria-label="Search tools" className={box} placeholder="Search tools" value={q} onChange={e => setQ(e.target.value)} />
    {[...new Set(found.map(t => t.category))].map(c => <Section key={c} title={c}><div className="grid gap-3 sm:grid-cols-2">{found.filter(t => t.category === c).map(t =>
      <a key={t.id} className={card + ' block'} href={t.id === 'testbank' ? '#testbank' : t.id === 'journal' ? '#journal' : ['tvm', 'depreciation', 'cashflow', 'ratios', 'bankrec'].includes(t.id) ? `#tool/${t.id}` : `#amortize/${t.id}`}><strong className="block">{t.name}</strong><span className="text-sm text-muted">{t.about}</span></a>)}</div></Section>)}
    {!found.length && <p className="text-muted">No tool matches that search.</p>}
    <SavedList items={saved ?? []} open={openSaved} />
  </div>
}

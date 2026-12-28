import { useState } from 'react'
import { db } from './db'
import { draftFrom, writeDraft } from './drafts'
import { viewSaved } from './calc'
import { SavedList } from './saved'
import { matches } from './search'
import type { SavedSchedule } from './types'
import { box, card, Section } from './ui'
import { useLive } from './useLive'

/** Only working tools are listed. Add an entry here when a tool is built. */
const tools = [
  { id: 'loan', category: 'Financial Mathematics', name: 'Loan and Note Amortization', about: 'Installments, custom payments, balloons and discounted notes.' },
  { id: 'bond', category: 'Financial Accounting', name: 'Bonds Payable', about: 'Issue price, premium or discount, and amortization.' },
  { id: 'lease', category: 'Financial Accounting', name: 'Lease Liability', about: 'PFRS 16 present value, schedule and entries.' },
]
export function ToolsPage() {
  const [q, setQ] = useState('')
  const saved = useLive(() => db.schedules.toArray()).data
  const found = tools.filter(t => matches(`${t.name} ${t.about} ${t.category}`, q))
  const open = (s: SavedSchedule) => {
    const tool = viewSaved(s).tool
    if (tool === 'loan' || tool === 'bond' || tool === 'lease') { writeDraft(draftFrom(s, tool)); location.hash = `amortize/${tool}` }
  }
  return <div className="space-y-4">
    <input aria-label="Search tools" className={box} placeholder="Search tools" value={q} onChange={e => setQ(e.target.value)} />
    {[...new Set(found.map(t => t.category))].map(c => <Section key={c} title={c}><div className="grid gap-3 sm:grid-cols-2">{found.filter(t => t.category === c).map(t =>
      <a key={t.id} className={card + ' block'} href={`#amortize/${t.id}`}><strong className="block">{t.name}</strong><span className="text-sm text-muted">{t.about}</span></a>)}</div></Section>)}
    {!found.length && <p className="text-muted">No tool matches that search.</p>}
    <SavedList items={saved ?? []} open={open} />
  </div>
}

import { money } from './amortization'
import { viewSaved } from './calc'
import { downloadCsv } from './csv'
import { db } from './db'
import type { Explanation } from './explain'
import type { SavedSchedule } from './types'
import { alt, card, run, Section } from './ui'

export function CalcTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  if (!rows.length) return null
  return <div className="overflow-x-auto rounded-xl border border-line bg-card"><table className="w-full whitespace-nowrap text-right font-mono text-xs">
    <thead><tr>{columns.map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, n) => <tr key={n} className="border-t border-line">{r.map((v, i) => <td key={i} className="p-2">{columns[i] !== 'Period' && typeof v === 'number' ? money(v) : v}</td>)}</tr>)}</tbody></table></div>
}
export function LearnView({ e }: { e: Explanation }) {
  return <div className="space-y-3 text-sm">
    <Section title="Concept"><p>{e.concept}</p></Section>
    <Section title="Formulas">{e.formulas.map(f => <div key={f.name} className={card + ' space-y-1 break-words'}><p className="font-bold">{f.name}</p><p className="font-mono">{f.formula}</p><p className="text-muted">{f.variables}</p><p className="font-mono">{f.substitution}</p><p className="font-bold">= {f.result}</p></div>)}</Section>
    <Section title="Step by step">{e.steps.map(s => <p key={s} className="break-words">{s}</p>)}</Section>
    <Section title="Answer"><p>{e.answer}</p></Section>
    <Section title="Accounting treatment"><p>{e.treatment}</p></Section>
    <Section title="Journal entries">{!e.entries.length && <p>No journal entry applies. See the accounting treatment above.</p>}{e.entries.map(entry => <div key={entry.title} className={card + ' space-y-2'}><p className="font-bold">{entry.title}</p>
      {entry.lines.map((l, i) => <div key={i} className="font-mono"><div className={'flex justify-between gap-2' + (l.credit ? ' pl-5' : '')}><span>{l.debit ? 'Dr.' : 'Cr.'} {l.account}</span><span className="shrink-0">₱{money(l.debit ?? l.credit ?? 0)}</span></div>
        <p className="font-sans text-muted">{l.why}</p></div>)}</div>)}</Section>
    <Section title="Assumptions and reminders">{e.reminders.map(r => <p key={r}>{r}</p>)}</Section>
  </div>
}
export function SavedList({ items, open }: { items: SavedSchedule[]; open?: (s: SavedSchedule) => void }) {
  if (!items.length) return null
  return <Section title="Saved calculations">{items.map(s => {
    const v = viewSaved(s)
    return <details key={s.id} className={card}><summary>{s.name}<span className="block text-xs text-muted">{v.title}, saved {new Date(s.updatedAt).toLocaleDateString()}</span></summary>
      <div className="space-y-3 pt-2">
        {v.inputs.map(([k, val]) => <p key={k} className="text-sm">{k}: {val}</p>)}
        {s.results?.map(r => <p key={r} className="text-sm text-muted">{r}</p>)}
        <CalcTable columns={v.columns} rows={v.rows} />
        {s.explanation && <details><summary>Learning Mode</summary><div className="pt-2"><LearnView e={s.explanation} /></div></details>}
        <div className="flex flex-wrap gap-2">{open && <button className={alt} onClick={() => open(s)}>Open and edit</button>}
          {v.rows.length > 0 && <button className={alt} onClick={() => downloadCsv('accounote-calculation.csv', [v.columns, ...v.rows])}>Export CSV</button>}
          <button className={alt + ' text-rose-500'} onClick={() => { if (confirm('Delete this saved calculation?')) run(db.schedules.delete(s.id)) }}>Delete</button></div>
      </div></details> })}</Section>
}

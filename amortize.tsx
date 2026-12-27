import { useState } from 'react'
import { amortize, cells, headers, money, type Inputs, type Kind, type Result } from './amortization'
import { downloadCsv } from './csv'
import { localDate } from './dates'
import { db } from './db'
import { newId } from './id'
import { toast } from './toast'
import type { SavedSchedule } from './types'
import { alt, box, btn, card, Pick, run, Section } from './ui'
import { useLive } from './useLive'

const blank = (): Inputs => ({ kind: 'loan', amount: '', stated: '', market: '', years: '', perYear: '1', timing: 'end', start: localDate(), rounding: 'cents', method: 'effective', payment: '', usefulLife: '' })

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return <div className="overflow-x-auto rounded-xl border border-line bg-card"><table className="w-full whitespace-nowrap text-right font-mono text-xs">
    <thead><tr>{head.map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
    <tbody>{rows.map(r => <tr key={String(r[0])} className="border-t border-line">{r.map((v, c) => <td key={c} className="p-2">{c > 1 && typeof v === 'number' ? money(v) : v}</td>)}</tr>)}</tbody></table></div>
}
const asTable = (s: SavedSchedule) => {
  const head = headers(s.inputs.kind as Kind)
  return { head, rows: s.rows.map(r => head.map(h => r[h])) }
}

export function AmortizePage({ problemId }: { problemId?: string }) {
  const [f, setF] = useState<Inputs>(blank)
  const [name, setName] = useState('')
  const [target, setTarget] = useState(problemId ?? '')
  const d = useLive(async () => ({ problems: await db.problems.toArray(), saved: await db.schedules.toArray() })).data
  const set = (k: keyof Inputs) => (v: string) => setF({ ...f, [k]: v } as Inputs)
  let result: Result | undefined, problem = ''
  if (f.amount.trim() && f.years.trim()) { try { result = amortize(f) } catch (e) { problem = (e as Error).message } }
  const field = (label: string, k: keyof Inputs, type = 'text') => <label className="block text-sm text-muted">{label}
    <input type={type} inputMode={type === 'text' ? 'decimal' : undefined} className={box + ' text-ink'} value={f[k]} onChange={e => set(k)(e.target.value)} /></label>
  const table = result && { head: headers(f.kind), rows: result.rows.map(cells) }
  const attach = () => {
    if (!table) return
    const at = new Date().toISOString()
    run(db.schedules.add({ id: newId(), createdAt: at, updatedAt: at, problemId: target || undefined, name: name.trim() || `${f.kind} schedule ${localDate()}`,
      inputs: { ...f }, rows: table.rows.map(r => Object.fromEntries(table.head.map((h, c) => [h, r[c]]))) }).then(() => toast(target ? 'Schedule attached to the problem.' : 'Schedule saved.')))
  }
  return <div className="space-y-4">
    <div className={card + ' space-y-3'}>
      <Pick label="Type" value={f.kind} set={set('kind')} options={[['loan', 'Note or loan payable'], ['bond', 'Bonds payable'], ['lease', 'Lease liability (PFRS 16)']]} />
      {field(f.kind === 'loan' ? 'Principal' : f.kind === 'bond' ? 'Face amount' : 'Lease payment per period', 'amount')}
      {f.kind !== 'lease' && field('Stated annual rate (%)', 'stated')}
      {field(f.kind === 'lease' ? 'Discount rate, annual (%)' : 'Market or effective annual rate (%), blank if same', 'market')}
      {field('Term in years', 'years')}
      <Pick label="Payment frequency" value={f.perYear} set={set('perYear')} options={[['1', 'Annual'], ['2', 'Semi-annual'], ['4', 'Quarterly'], ['12', 'Monthly']]} />
      {f.kind !== 'bond' && <Pick label="Payment timing" value={f.timing} set={set('timing')} options={[['end', 'End of period (ordinary)'], ['begin', 'Beginning (annuity due)']]} />}
      {f.kind === 'loan' && field('Custom payment per period (optional)', 'payment')}
      {f.kind === 'bond' && <Pick label="Amortization method" value={f.method} set={set('method')} options={[['effective', 'Effective interest'], ['straight', 'Straight-line']]} />}
      {f.kind === 'lease' && field('Depreciation years (blank means lease term)', 'usefulLife')}
      {field('Start date', 'start', 'date')}
      <Pick label="Rounding" value={f.rounding} set={set('rounding')} options={[['cents', 'Round each period to centavos'], ['unrounded', 'Unrounded, adjust last period']]} />
    </div>
    {problem && <p role="alert" className="text-rose-500">{problem}</p>}
    {result && table && <>
      <Section title="How it was computed"><div className={card + ' space-y-1 text-sm'}>{result.notes.map(n => <p key={n}>{n}</p>)}</div></Section>
      <p className={result.reconciled ? 'text-emerald-500' : 'text-rose-500'}>{result.reconciled ? `Reconciled: ${f.kind === 'bond' ? 'carrying amount ends at face value' : 'balance ends at zero'}.` : 'Does not reconcile. Check your inputs.'}</p>
      <Table {...table} />
      <button className={alt} onClick={() => downloadCsv(`accounote-schedule-${localDate()}.csv`, [table.head, ...table.rows])}>Export CSV</button>
      <div className={card + ' space-y-3'}>
        <label className="block text-sm text-muted">Schedule name<input className={box + ' text-ink'} value={name} onChange={e => setName(e.target.value)} /></label>
        <Pick label="Attach to problem" value={target} set={setTarget} options={[['', 'No problem, just save'], ...(d?.problems ?? []).map(p => [p.id, (p.title || p.question).slice(0, 60)] as [string, string])]} />
        <button className={btn + ' w-full'} onClick={attach}>{target ? 'Attach Schedule to Problem' : 'Save Schedule'}</button>
      </div></>}
    <Saved items={d?.saved ?? []} open={s => { setF({ ...blank(), ...s.inputs } as Inputs); setName(s.name); setTarget(s.problemId ?? ''); scrollTo(0, 0) }} />
  </div>
}

function Saved({ items, open }: { items: SavedSchedule[]; open?: (s: SavedSchedule) => void }) {
  if (!items.length) return null
  return <Section title="Saved schedules">{items.map(s => <details key={s.id} className={card}><summary>{s.name}</summary><div className="space-y-2 pt-2">
    <Table {...asTable(s)} />
    <div className="flex flex-wrap gap-2">{open && <button className={alt} onClick={() => open(s)}>Load inputs</button>}
      <button className={alt} onClick={() => { const t = asTable(s); downloadCsv('accounote-schedule.csv', [t.head, ...t.rows]) }}>Export CSV</button>
      <button className={alt + ' text-rose-500'} onClick={() => { if (confirm('Delete this schedule?')) run(db.schedules.delete(s.id)) }}>Delete</button></div>
  </div></details>)}</Section>
}

export function AttachedSchedules({ problemId }: { problemId: string }) {
  const items = useLive(() => db.schedules.where('problemId').equals(problemId).toArray(), [problemId]).data
  return <div className="space-y-2"><Saved items={items ?? []} /><a className={alt + ' inline-block'} href={`#amortize/${problemId}`}>Add amortization schedule</a></div>
}

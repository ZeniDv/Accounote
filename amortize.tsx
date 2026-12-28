import { useState } from 'react'
import { amortize, cells, headers, money, type Inputs, type Kind, type Result } from './amortization'
import { toolNames, viewSaved, warnings } from './calc'
import { downloadCsv } from './csv'
import { localDate } from './dates'
import { db } from './db'
import { blankDraft, draftFrom, openSaved, readDraft, writeDraft, type Draft } from './drafts'
import { explainAmortization } from './explain'
import { newId } from './id'
import { CalcTable, LearnView, SavedList } from './saved'
import { toast } from './toast'
import type { SavedSchedule } from './types'
import { alt, box, btn, card, Pick, run, Section } from './ui'
import { useLive } from './useLive'

const kinds: Kind[] = ['loan', 'bond', 'lease']
const isKind = (v: string): v is Kind => (kinds as string[]).includes(v)
/** arg is a tool name, a problem id (to attach to), or empty */
function initial(arg = ''): Draft {
  if (isKind(arg)) return readDraft(arg)
  // Coming from a problem: never carry over a saved record's id, or saving would move that record.
  return arg ? { ...readDraft('loan'), id: undefined, name: '', target: arg } : readDraft('loan')
}

export function AmortizePage({ arg }: { arg?: string }) {
  const [draft, setDraft] = useState(() => initial(arg))
  const d = useLive(async () => ({ problems: await db.problems.toArray(), saved: await db.schedules.toArray() })).data
  const { f, name, target, id, learn } = draft
  const update = (next: Draft) => { setDraft(next); writeDraft(next) }
  const set = (k: keyof Inputs) => (v: string) => update({ ...draft, f: { ...f, [k]: v } as Inputs })
  let result: Result | undefined, problem = ''
  if (f.amount.trim() && f.years.trim()) { try { result = amortize(f) } catch (e) { problem = (e as Error).message } }
  const field = (label: string, k: keyof Inputs, type = 'text') => <label className="block text-sm text-muted">{label}
    <input type={type} inputMode={type === 'text' ? 'decimal' : undefined} className={box + ' text-ink'} value={f[k] ?? ''} onChange={e => set(k)(e.target.value)} /></label>
  const table = result && { columns: headers(f.kind), rows: result.rows.map(cells) }
  const explanation = result && explainAmortization(f, result)
  const exists = !!d?.saved.some(s => s.id === id)
  const save = (asNew: boolean) => run((async () => {
    if (!table || !result || !explanation) return
    const at = new Date().toISOString()
    const old = !asNew && id ? await db.schedules.get(id) : undefined
    const recordId = old?.id ?? newId()
    const problemId = target && await db.problems.get(target) ? target : undefined
    const label = name.trim() || `${toolNames[f.kind]} ${localDate()}`
    await db.schedules.put({ id: recordId, createdAt: old?.createdAt ?? at, updatedAt: at, problemId, tool: f.kind, name: asNew && old === undefined && id ? `${label} (copy)` : label,
      inputs: { ...f }, columns: table.columns, results: [...result.notes, ...warnings(f.kind, result, f.rounding === 'unrounded')], explanation,
      rows: table.rows.map(r => Object.fromEntries(table.columns.map((h, i) => [h, r[i]]))) })
    update({ ...draft, id: recordId })
    toast(old ? 'Saved calculation updated.' : 'Calculation saved.')
  })())
  const open = (s: SavedSchedule) => {
    const tool = viewSaved(s).tool
    if (!isKind(tool)) { openSaved(s); return }
    update(draftFrom(s, tool)); scrollTo(0, 0)
    if (!arg || isKind(arg)) location.hash = `amortize/${tool}`
  }
  return <div className="space-y-4">
    <a className="text-indigo-400" href="#tools">← Accounting Tools</a>
    <div className={card + ' space-y-3'}>
      <Pick label="Type" value={f.kind} set={v => {
        if (!isKind(v)) return
        // Keep the address in step with the tool, so a refresh reopens the same one.
        if (!arg || isKind(arg)) location.hash = `amortize/${v}`
        else setDraft({ ...readDraft(v), id: undefined, target })
      }} options={kinds.map(k => [k, toolNames[k]])} />
      {field(f.kind === 'loan' ? 'Principal or face amount' : f.kind === 'bond' ? 'Face amount' : 'Lease payment per period', 'amount')}
      {f.kind !== 'lease' && field('Stated annual rate (%)', 'stated')}
      {field(f.kind === 'lease' ? 'Discount rate, annual (%)' : f.kind === 'bond' ? 'Market annual rate (%)' : 'Market annual rate (%), blank if same', 'market')}
      {f.kind === 'bond' && field('Issue price (only to solve the yield; leave market rate blank)', 'price' as keyof Inputs)}
      {field('Term in years', 'years')}
      <Pick label="Payment frequency" value={f.perYear} set={set('perYear')} options={[['1', 'Annual'], ['2', 'Semi-annual'], ['4', 'Quarterly'], ['12', 'Monthly']]} />
      {f.kind !== 'bond' && <Pick label="Payment timing" value={f.timing} set={set('timing')} options={[['end', 'End of period (ordinary)'], ['begin', 'Beginning (annuity due)']]} />}
      {f.kind === 'loan' && field('Custom payment per period (optional)', 'payment')}
      {f.kind === 'bond' && <Pick label="Amortization method" value={f.method} set={set('method')} options={[['effective', 'Effective interest'], ['straight', 'Straight-line']]} />}
      {f.kind === 'lease' && <>{field('Depreciation years (blank means lease term)', 'usefulLife')}{field('Initial direct costs (optional)', 'directCosts')}
        {field('Lease incentives received (optional)', 'incentives')}{field('Guaranteed residual payment expected at end (optional)', 'residual')}</>}
      {field('Start date', 'start', 'date')}
      <Pick label="Rounding" value={f.rounding} set={set('rounding')} options={[['cents', 'Round each period to centavos'], ['unrounded', 'Unrounded, adjust last period']]} />
      <button className={alt} onClick={() => update(blankDraft(f.kind))}>Reset inputs</button>
    </div>
    <div className="flex gap-2" role="tablist">{[false, true].map(v => <button key={String(v)} role="tab" aria-selected={learn === v} className={(learn === v ? btn : alt) + ' flex-1'} onClick={() => update({ ...draft, learn: v })}>{v ? 'Learning Mode' : 'Quick Calculate'}</button>)}</div>
    {!result && !problem && <p className="text-muted">Enter the amount, rates and term to see the result.</p>}
    {problem && <p role="alert" className="text-rose-500">{problem}</p>}
    {result && table && explanation && <>
      {warnings(f.kind, result, f.rounding === 'unrounded').map(w => <p key={w} role="alert" className="rounded-xl border border-amber-500 p-3">{w}</p>)}
      {learn ? <LearnView e={explanation} /> : <>
        <div className={card}><p className="text-sm text-muted">Initial carrying amount</p><p className="text-2xl font-bold">₱{money(result.initial)}</p><p className="text-sm text-muted">First payment ₱{money(result.rows[0].cash)}, final payment ₱{money(result.rows[result.rows.length - 1].cash)}</p></div>
        <Section title="Assumptions">{result.notes.map(n => <p key={n} className="text-sm">{n}</p>)}</Section></>}
      <p className={result.reconciled ? 'text-emerald-500' : 'text-rose-500'}>{result.reconciled ? `Reconciled: ${f.kind === 'bond' ? 'carrying amount ends at face value' : 'balance ends at zero'}.` : 'Does not reconcile. Check your inputs.'}</p>
      <CalcTable {...table} />
      <button className={alt} onClick={() => downloadCsv(`accounote-schedule-${localDate()}.csv`, [table.columns, ...table.rows])}>Export CSV</button>
      <div className={card + ' space-y-3'}>
        <label className="block text-sm text-muted">Name<input className={box + ' text-ink'} value={name} onChange={e => update({ ...draft, name: e.target.value })} /></label>
        <Pick label="Attach to problem" value={target} set={v => update({ ...draft, target: v })} options={[['', 'Not attached'], ...(d?.problems ?? []).map(p => [p.id, (p.title || p.question).slice(0, 60)] as [string, string])]} />
        <button className={btn + ' w-full'} onClick={() => save(false)}>{exists ? 'Update saved calculation' : 'Save calculation'}</button>
        {exists && <button className={alt + ' w-full'} onClick={() => save(true)}>Save as New</button>}
      </div></>}
    <SavedList items={d?.saved ?? []} open={open} />
  </div>
}

export function AttachedSchedules({ problemId }: { problemId: string }) {
  const items = useLive(() => db.schedules.where('problemId').equals(problemId).toArray(), [problemId]).data
  return <div className="space-y-2"><SavedList items={items ?? []} /><a className={alt + ' inline-block'} href={`#amortize/${problemId}`}>Add amortization schedule</a></div>
}

import { useState } from 'react'
import { depreciationTool } from './depreciation'
import { cashflowTool } from './cashflow'
import { FlowEditor } from './flowEditor'
import { bankTool } from './bankrec'
import { ItemEditor } from './itemEditor'
import { ratioTool } from './ratios'
import { downloadCsv } from './csv'
import { localDate } from './dates'
import { db } from './db'
import { openSaved, readToolDraft, writeToolDraft, type ToolDraft } from './drafts'
import { newId } from './id'
import { CalcTable, LearnView, SavedList } from './saved'
import { toast } from './toast'
import type { Output, Tool } from './toolkit'
import { tvmTool } from './tvm'
import { alt, box, btn, card, Pick, run } from './ui'
import { useLive } from './useLive'

export const generalTools: Tool[] = [tvmTool, depreciationTool, cashflowTool, ratioTool, bankTool]

export function ToolPage({ id }: { id: string }) {
  const tool = generalTools.find(t => t.id === id)
  return tool ? <ToolForm tool={tool} /> : <p className="text-muted">Tool not found. <a href="#tools">Back to tools</a></p>
}
function ToolForm({ tool }: { tool: Tool }) {
  const [draft, setDraft] = useState(() => readToolDraft(tool.id, tool.defaults))
  const d = useLive(async () => ({ problems: await db.problems.toArray(), saved: await db.schedules.toArray() })).data
  const { v, name, target, learn } = draft
  const update = (next: ToolDraft) => { setDraft(next); writeToolDraft(tool.id, next) }
  const set = (k: string) => (value: string) => { const next = { ...v, [k]: value }; update({ ...draft, v: tool.normalize ? tool.normalize(next) : next }) }
  let out: Output | undefined, problem = ''
  if (tool.ready(v)) { try { out = tool.compute(v) } catch (e) { problem = (e as Error).message } }
  const exists = !!d?.saved.some(s => s.id === draft.id)
  const save = (asNew: boolean) => run((async () => {
    if (!out) return
    const at = new Date().toISOString()
    const old = !asNew && draft.id ? await db.schedules.get(draft.id) : undefined
    const recordId = old?.id ?? newId()
    const label = name.trim() || `${tool.name} ${localDate()}`
    const columns = out.columns
    await db.schedules.put({ id: recordId, createdAt: old?.createdAt ?? at, updatedAt: at, tool: tool.id, name: asNew && draft.id ? `${label} (copy)` : label,
      problemId: target && await db.problems.get(target) ? target : undefined, inputs: { ...v }, columns,
      results: [...out.summary.map(([k, value]) => `${k}: ${value}`), ...out.warnings], explanation: out.explanation,
      rows: out.rows.map(r => Object.fromEntries(columns.map((h, i) => [h, r[i]]))) })
    update({ ...draft, id: recordId })
    toast(old ? 'Saved calculation updated.' : 'Calculation saved.')
  })())
  return <div className="space-y-4">
    <a className="text-indigo-400" href="#tools">← Accounting Tools</a>
    <div className={card + ' space-y-3'}>
      {tool.fields.filter(f => !f.show || f.show(v)).map(f => f.type === 'flows'
        ? <FlowEditor key={f.key} label={f.label} value={v[f.key]} set={set(f.key)} start={v.start} />
        : f.type === 'items' ? <ItemEditor key={f.key} label={f.label} value={v[f.key]} set={set(f.key)} />
        : f.options
        ? <Pick key={f.key + f.label} label={f.label} value={v[f.key]} set={set(f.key)} options={f.options} />
        : <label key={f.key} className="block text-sm text-muted">{f.label}<input type={f.type ?? 'text'} inputMode={f.key === 'unitsPerYear' ? 'numeric' : f.signed ? 'text' : 'decimal'} className={box + ' text-ink'} value={v[f.key]} onChange={e => set(f.key)(e.target.value)} /></label>)}
      <button className={alt} onClick={() => update({ v: { ...tool.defaults }, name: '', target: '', learn })}>Reset inputs</button>
    </div>
    <div className="flex gap-2" role="tablist">{[false, true].map(x => <button key={String(x)} role="tab" aria-selected={learn === x} className={(learn === x ? btn : alt) + ' flex-1'} onClick={() => update({ ...draft, learn: x })}>{x ? 'Learning Mode' : 'Quick Calculate'}</button>)}</div>
    {!out && !problem && <p className="text-muted">Fill in the figures to see the result.</p>}
    {problem && <p role="alert" className="text-rose-500">{problem}</p>}
    {out && <>
      {out.warnings.map(w => <p key={w} role="alert" className="rounded-xl border border-amber-500 p-3">{w}</p>)}
      {learn ? <LearnView e={out.explanation} /> : <div className={card}>{out.summary.map(([k, value]) => <p key={k} className="flex justify-between gap-2"><span className="text-muted">{k}</span><strong>{value}</strong></p>)}</div>}
      <CalcTable columns={out.columns} rows={out.rows} />
      {out.rows.length > 0 && <button className={alt} onClick={() => downloadCsv(`accounote-${tool.id}-${localDate()}.csv`, [out!.columns, ...out!.rows])}>Export CSV</button>}
      <div className={card + ' space-y-3'}>
        <label className="block text-sm text-muted">Name<input className={box + ' text-ink'} value={name} onChange={e => update({ ...draft, name: e.target.value })} /></label>
        <Pick label="Attach to problem" value={target} set={x => update({ ...draft, target: x })} options={[['', 'Not attached'], ...(d?.problems ?? []).map(p => [p.id, (p.title || p.question).slice(0, 60)] as [string, string])]} />
        <button className={btn + ' w-full'} onClick={() => save(false)}>{exists ? 'Update saved calculation' : 'Save calculation'}</button>
        {exists && <button className={alt + ' w-full'} onClick={() => save(true)}>Save as New</button>}
      </div></>}
    <SavedList items={d?.saved ?? []} open={s => { if (openSaved(s) === tool.id) setDraft(readToolDraft(tool.id, tool.defaults)) }} />
  </div>
}

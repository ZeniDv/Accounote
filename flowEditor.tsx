import { useState } from 'react'
import { addMonths } from './amortization'
import { flowTypes, needsAmount, readFlows, type Flow, type FlowType } from './cashflow'
import { alt, box, card } from './ui'

export function FlowEditor({ label, value, set, start }: { label: string; value: string; set: (v: string) => void; start: string }) {
  const flows = readFlows(value)
  const [every, setEvery] = useState('1')
  const [times, setTimes] = useState('12')
  const save = (next: Flow[]) => set(JSON.stringify(next))
  const change = (i: number, patch: Partial<Flow>) => save(flows.map((f, n) => n === i ? { ...f, ...patch } : f))
  const repeat = () => {
    const last = flows[flows.length - 1], gap = Number(every), count = Number(times)
    const from = last?.date || start
    if (!from || !(gap >= 1) || !(count >= 1) || flows.length + count > 600) { alert('Set a start date, a gap of at least 1 month and no more than 600 rows.'); return }
    save([...flows, ...Array.from({ length: Math.floor(count) }, (_, k) => ({ date: addMonths(from, (k + 1) * Math.floor(gap)), type: last?.type ?? 'payment' as FlowType, amount: last?.amount ?? '' }))])
  }
  return <div className="space-y-2"><p className="text-sm text-muted">{label}</p>
    {flows.map((f, i) => <div key={i} className="space-y-2 rounded-lg border border-line p-2">
      <div className="flex gap-2"><input aria-label={`Date, row ${i + 1}`} type="date" className={box} value={f.date} onChange={e => change(i, { date: e.target.value })} />
        <button className={alt} aria-label={`Remove row ${i + 1}`} onClick={() => save(flows.filter((_, n) => n !== i))}>✕</button></div>
      <select aria-label={`Type, row ${i + 1}`} className={box} value={f.type} onChange={e => change(i, { type: e.target.value as FlowType })}>{flowTypes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      {needsAmount(f.type) && <input aria-label={`Amount, row ${i + 1}`} inputMode="decimal" placeholder={f.type === 'rate' ? 'New annual rate %' : 'Amount'} className={box} value={f.amount} onChange={e => change(i, { amount: e.target.value })} />}
    </div>)}
    <button className={alt} onClick={() => save([...flows, { date: flows[flows.length - 1]?.date ?? start, type: 'payment', amount: '' }])}>+ Add row</button>
    <div className={card + ' space-y-2'}><p className="text-sm">Repeat the last row</p><div className="flex gap-2">
      <label className="flex-1 text-xs text-muted">Every (months)<input inputMode="numeric" className={box} value={every} onChange={e => setEvery(e.target.value)} /></label>
      <label className="flex-1 text-xs text-muted">How many more<input inputMode="numeric" className={box} value={times} onChange={e => setTimes(e.target.value)} /></label></div>
      <button className={alt} onClick={repeat}>Add repeated rows</button></div>
  </div>
}

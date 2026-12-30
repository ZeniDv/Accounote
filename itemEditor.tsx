import { itemKinds, readItems, type Item } from './bankrec'
import { alt, box } from './ui'

export function ItemEditor({ label, value, set }: { label: string; value: string; set: (v: string) => void }) {
  const items = readItems(value)
  const save = (next: Item[]) => set(JSON.stringify(next))
  const change = (i: number, patch: Partial<Item>) => save(items.map((x, n) => n === i ? { ...x, ...patch } : x))
  return <div className="space-y-2"><p className="text-sm text-muted">{label}</p>
    {items.map((x, i) => <div key={i} className="space-y-2 rounded-lg border border-line p-2">
      <div className="flex gap-2"><select aria-label={`Type of item ${i + 1}`} className={box} value={x.kind} onChange={e => change(i, { kind: e.target.value })}>{Object.entries(itemKinds).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <button className={alt} aria-label={`Remove item ${i + 1}`} onClick={() => save(items.filter((_, n) => n !== i))}>✕</button></div>
      <input aria-label={`Amount of item ${i + 1}`} inputMode="decimal" placeholder="Amount" className={box} value={x.amount} onChange={e => change(i, { amount: e.target.value })} />
      <input aria-label={`Description of item ${i + 1}`} placeholder="Your own description (optional)" className={box} value={x.note} onChange={e => change(i, { note: e.target.value })} />
    </div>)}
    <button className={alt} onClick={() => save([...items, { kind: 'dit', amount: '', note: '' }])}>+ Add item</button>
  </div>
}

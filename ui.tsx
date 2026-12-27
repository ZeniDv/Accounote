import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { db } from './db'
import { toast } from './toast'
import { useLive } from './useLive'
import type { Problem } from './types'

export const btn = 'rounded-xl bg-indigo-500 hover:bg-indigo-600 px-4 py-3 font-semibold text-white disabled:opacity-50'
export function Row({ icon: Icon, title, subtitle, end }: { icon: any; title: string; subtitle?: string; end?: ReactNode }) {
  return <span className="flex items-center gap-3 p-4"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400"><Icon size={18} /></span>
    <span className="flex-1"><span className="block">{title}</span>{subtitle && <span className="block text-xs text-muted">{subtitle}</span>}</span>{end}</span>
}
export const card = 'rounded-xl border border-line bg-card p-4'
export function Stat({ label, value, note, tone = '' }: { label: string; value: number; note?: string; tone?: string }) {
  return <div className={card}><p className="text-sm text-muted">{label}</p><p className={'text-3xl font-bold ' + tone}>{value}</p>{note && <p className="text-xs text-muted">{note}</p>}</div>
}
export function Bar({ label, value, max, text, color = 'bg-indigo-500' }: { label: string; value: number; max: number; text: string; color?: string }) {
  return <div><div className="mb-1 flex justify-between gap-2 text-sm"><span>{label}</span><span className="shrink-0 text-muted">{text}</span></div>
    <div className="h-2 rounded-full bg-line"><div className={'h-2 rounded-full ' + color} style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div></div>
}
export const alt = 'rounded-lg border border-line px-3 py-2 text-sm'
export const box = 'w-full rounded-lg border border-line bg-card p-3'
export const list = 'divide-y divide-line rounded-xl border border-line bg-card'
export const run = (p: Promise<unknown>) => p.catch(e => toast((e as Error).message, 'error'))

export function Pick({ label, value, set, options }: { label: string; value: string; set: (v: string) => void; options: [string, string][] }) {
  return <label className="block text-sm text-muted">{label}
    <select className={box + ' text-ink'} value={value} onChange={e => set(e.target.value)}>
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select></label>
}
export function Area({ label, value, set, bare }: { label: string; value: string; set: (v: string) => void; bare?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [mono, setMono] = useState(false)
  const insert = (t: string) => {
    const el = ref.current!
    el.setRangeText(t, el.selectionStart, el.selectionEnd, 'end'); el.focus(); set(el.value)
  }
  return <div>
    <span className="text-sm text-muted">{label}</span>
    {!bare && <div className="my-1 flex flex-wrap gap-1">
      {['Dr. ', 'Cr. ', '₱', '÷', '×', '\n──────────\n'].map(t =>
        <button type="button" key={t} className={alt} onClick={() => insert(t)}>{t.includes('─') ? '───' : t.trim()}</button>)}
      <button type="button" className={alt} aria-pressed={mono} onClick={() => setMono(!mono)}>Mono{mono ? ' ✓' : ''}</button>
    </div>}
    <textarea ref={ref} aria-label={label} rows={4} className={box + (mono ? ' font-mono text-sm' : '')} value={value} onChange={e => set(e.target.value)} />
  </div>
}
export function AttachmentImage({ blob }: { blob?: Blob }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!blob) return
    const u = URL.createObjectURL(blob); setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob?.size, blob?.type])
  return url ? <img src={url} alt="Problem attachment" className="max-w-full rounded-lg" /> : <p className="text-muted">Image unavailable.</p>
}
export function Problems({ items, empty = 'No problems yet. Tap Log Problem to add one.' }: { items: Problem[]; empty?: string }) {
  const topics = useLive(() => db.topics.toArray()).data
  if (!items.length) return <p className="text-muted">{empty}</p>
  const color = { Mastered: 'border-emerald-500', Learning: 'border-amber-500', 'Needs Review': 'border-rose-500', Unattempted: 'border-line' }
  return <ul className="space-y-2">{items.map(p => <li key={p.id}>
    <a href={`#problem/${p.id}`} className={`block rounded-lg border-l-4 bg-card p-3 ${color[p.masteryStatus]}`}>
      <strong className="line-clamp-2">{p.favorite ? '★ ' : ''}{p.title || p.question}</strong>
      <span className="block text-sm text-muted">{topics?.find(t => t.id === p.topicId)?.name}, {p.difficulty ?? 'no difficulty'}, {p.masteryStatus}, review {p.nextReviewDate}</span>
    </a></li>)}</ul>
}
export const Section = ({ title, children }: { title: string; children: ReactNode }) =>
  <section className="space-y-2"><h2 className="font-bold">{title}</h2>{children}</section>

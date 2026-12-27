import { useEffect, useState } from 'react'
import { Bug, CalendarDays, Check, ChevronRight, Copy, Lock, Moon, RefreshCw, Smartphone, Tags } from 'lucide-react'
import { Backups } from './backups'
import { db } from './db'
import { newId } from './id'
import { useInstall } from './install'
import { Legal } from './legal'
import { HelpTools, PinSettings } from './supportUI'
import { toast } from './toast'
import { alt, box, btn, Row, run } from './ui'
import { checkForUpdates } from './update'
import { useLive } from './useLive'
import { VERSION } from './version'

const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`
async function storageState() {
  const e = await navigator.storage?.estimate?.()
  return { used: e?.usage ?? 0, quota: e?.quota ?? 0, kept: await navigator.storage?.persisted?.() }
}

function StorageStatus() {
  const [s, set] = useState<Awaited<ReturnType<typeof storageState>>>()
  const read = () => run(storageState().then(set))
  useEffect(() => { read() }, [])
  if (!s) return null
  return <div className="space-y-2 p-4">
    <span className={`inline-block rounded-full border px-3 py-1 text-sm ${s.kept ? 'border-emerald-500 text-emerald-500' : 'border-amber-500 text-amber-500'}`}>
      {s.kept ? 'Storage Protected' : 'Storage not protected'} • {mb(s.used)} used</span>
    {s.quota > 0 && s.used / s.quota > 0.8 && <p className="text-rose-500">Storage is nearly full. Download a backup, then free some space.</p>}
    {s.kept === false && <button className={alt} onClick={() => run(navigator.storage.persist().then(ok => { read(); toast(ok ? 'Storage is now protected.' : 'The browser said no. Installing the app may help.', ok ? 'ok' : 'error') }))}>Protect my data</button>}
  </div>
}

const Group = ({ title, children }: { title: string; children: any }) => <section className="space-y-2">
  <h2 className="px-1 text-xs font-bold uppercase tracking-widest text-muted">{title}</h2><div className="surface rows overflow-hidden">{children}</div></section>

export function SettingsPage({ theme }: { theme: string }) {
  const d = useLive(async () => ({ errors: await db.errorCategories.toArray(), exam: (await db.settings.get('examDate'))?.value ?? '',
    label: (await db.settings.get('examLabel'))?.value ?? '' })).data
  const app = useInstall()
  const [sheet, setSheet] = useState(false)
  const [copied, setCopied] = useState(false)
  if (!d) return null
  const light = theme === 'light'
  const category = (id: string, old = '') => { const name = prompt('Error type name', old)?.trim(); if (name) run(db.errorCategories.put({ id, name })) }
  const report = `What happened:\n\nSteps to repeat it:\n\nApp version: ${VERSION}\n\n(Do not include private study data.)`
  const copy = () => run(storageState().then(async s => {
    await navigator.clipboard.writeText(`Accounote ${VERSION}\nStorage used: ${mb(s.used)} of ${mb(s.quota)}\nProtected: ${s.kept ? 'yes' : 'no'}\nInstalled: ${app.installed ? 'yes' : 'no'}\n${navigator.userAgent}`)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }))
  return <div className="space-y-6">
    <Group title="General">
      <button role="switch" aria-checked={!light} className="w-full text-left" onClick={() => run(db.settings.put({ key: 'theme', value: light ? 'dark' : 'light' }))}>
        <Row icon={Moon} title="Dark theme" end={<span className={`flex h-7 w-12 rounded-full p-1 ${light ? 'justify-start bg-line' : 'justify-end bg-indigo-500'}`}><span className="h-5 w-5 rounded-full bg-white" /></span>} /></button>
      <Row icon={Smartphone} title="Install App" subtitle={app.installed ? 'Already installed' : app.install ? 'Add Accounote to your phone' : 'Browser menu ⋮ → Add to Home screen'}
        end={app.installed ? <Check className="text-emerald-500" /> : app.install ? <button className={btn} onClick={() => run(app.install!())}>Install</button> : null} />
    </Group>
    <Group title="Study">
      <div className="space-y-2 pb-4"><Row icon={CalendarDays} title="CPALE target date" subtitle="Optional countdown on Home" />
        <div className="space-y-2 px-4"><input aria-label="Target date" type="date" className={box} value={d.exam} onChange={e => run(e.target.value ? db.settings.put({ key: 'examDate', value: e.target.value }) : db.settings.delete('examDate'))} />
          <input aria-label="Exam label" placeholder="Exam label (optional)" className={box} value={d.label} onChange={e => run(db.settings.put({ key: 'examLabel', value: e.target.value }))} />
          {d.exam && <button className={alt} onClick={() => run(db.settings.delete('examDate'))}>Remove date</button>}</div></div>
      <button className="w-full text-left" onClick={() => setSheet(true)}><Row icon={Tags} title={`Error Categories • ${d.errors.length}`} end={<ChevronRight />} /></button>
      <details><summary className="list-none"><Row icon={Lock} title="PIN lock" subtitle="Optional screen lock" end={<ChevronRight />} /></summary><div className="px-4 pb-4"><PinSettings /></div></details>
    </Group>
    <Group title="Data & Backups"><StorageStatus /><Backups /></Group>
    <Group title="About & Support">
      <HelpTools />
      <a className="block" href={'https://github.com/ZeniDv/Accounote/issues/new?title=Feedback%3A%20&body=' + encodeURIComponent(report)} target="_blank" rel="noopener noreferrer">
        <Row icon={Bug} title="Report a bug or send feedback" subtitle="Share issues or feature ideas" end={<ChevronRight />} /></a>
      <button className="w-full text-left" onClick={copy}><Row icon={Copy} title="Copy diagnostic info" subtitle="Copies app version & storage info for bug reports"
        end={copied ? <span role="status" className="text-sm text-emerald-500">Copied!</span> : <Copy size={18} />} /></button>
      <div className="space-y-2 p-4 text-center"><p className="font-bold">Enjoying Accounote?</p>
        <a className="block rounded-xl border-t border-white/25 bg-[#29ABE0] px-5 py-3 font-bold text-white shadow-lg shadow-[#29ABE0]/20 active:scale-[0.98]" href="https://ko-fi.com/davedeocos" target="_blank" rel="noopener noreferrer">☕ Support me on Ko-fi</a>
        <p className="text-xs text-muted">Totally optional! This is one of my few projects, and there won’t be any donation-based features 😄</p></div>
      <button className="w-full text-left" onClick={() => run(checkForUpdates().then(m => toast(m)))}><Row icon={RefreshCw} title="Check for updates" subtitle={`Accounote v${VERSION} • Created by ZeniDV (Davenci)`} end={<ChevronRight />} /></button>
      <div className="p-4"><Legal /></div>
    </Group>
    {sheet && <div className="fixed inset-0 z-30 flex items-end bg-black/60" onClick={() => setSheet(false)}>
      <div role="dialog" aria-label="Error categories" className="surface max-h-[80%] w-full space-y-3 overflow-y-auto p-4 pb-8" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between"><h2 className="font-bold">Error Categories</h2><button className={alt} onClick={() => setSheet(false)}>Close</button></div>
        {d.errors.map(e => <div key={e.id} className="flex items-center gap-2"><span className="flex-1">{e.name}</span>
          <button className={alt} onClick={() => category(e.id, e.name)}>Rename</button>
          <button className={alt + ' text-rose-500'} onClick={() => { if (confirm(`Delete "${e.name}"? Problems using it become unclassified.`)) run(db.transaction('rw', db.errorCategories, db.problems, async () => {
            await db.problems.toCollection().modify(p => { if (p.errorCategoryId === e.id) delete p.errorCategoryId })
            await db.errorCategories.delete(e.id)
          })) }}>Delete</button></div>)}
        <button className={btn + ' w-full'} onClick={() => category(newId())}>+ Add category</button></div></div>}
  </div>
}

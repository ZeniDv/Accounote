import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { db } from './db'
import { newId } from './id'
import { useInstall } from './install'
import { Backups } from './backups'
import { Legal } from './legal'
import { alt, Bar, box, btn, card, run, Section } from './ui'
import { useLive } from './useLive'

const report = 'What happened:\n\nWhat I expected:\n\nSteps to repeat it:\n1. \n\nPhone and browser:\n\nApp version: 1.2.0\n\n(Do not include private study data.)'
const issueUrl = 'https://github.com/ZeniDv/Accounote/issues/new?title=Feedback%3A%20&body=' + encodeURIComponent(report)
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`

function Storage() {
  const [s, set] = useState<{ used?: number; quota?: number; kept?: boolean }>({})
  const read = async () => {
    const e = await navigator.storage?.estimate?.()
    set({ used: e?.usage, quota: e?.quota, kept: await navigator.storage?.persisted?.() })
  }
  useEffect(() => { run(read()) }, [])
  const ratio = s.quota ? (s.used ?? 0) / s.quota : 0
  return <div className={card + ' space-y-3'}>
    {s.quota ? <Bar label="Storage used" value={s.used ?? 0} max={s.quota} text={`${mb(s.used ?? 0)} of ${mb(s.quota)}`} color={ratio > 0.8 ? 'bg-rose-500' : 'bg-emerald-500'} />
      : <p className="text-muted">This browser does not report storage usage.</p>}
    {ratio > 0.8 && <p className="text-rose-500">Storage is nearly full. Download a backup, then free some space.</p>}
    <p className="text-sm">Persistent storage: {s.kept === undefined ? 'not supported' : s.kept ? 'granted' : 'not granted'}</p>
    <p className="text-xs text-muted">Granted means the browser should not clear your data on its own when space runs low. It does not replace a backup.</p>
    {s.kept === false && <button className={alt} onClick={() => run(navigator.storage.persist().then(async ok => { await read(); if (!ok) alert('The browser did not grant it. Installing the app may help.') }))}>Request persistent storage</button>}
  </div>
}

export function SettingsPage({ theme }: { theme: string }) {
  const d = useLive(async () => ({ errors: await db.errorCategories.toArray(), exam: (await db.settings.get('examDate'))?.value ?? '',
    label: (await db.settings.get('examLabel'))?.value ?? '', last: (await db.settings.get('lastBackup'))?.value })).data
  const app = useInstall()
  if (!d) return null
  const category = (id: string, old = '') => { const name = prompt('Error type name', old)?.trim(); if (name) run(db.errorCategories.put({ id, name })) }
  const light = theme === 'light'
  const disabled = 'w-full rounded-xl border px-4 py-3 font-semibold flex justify-center gap-2'
  return <div className="space-y-6">
    <Section title="Preferences"><div className={card + ' space-y-3'}>
      <button role="switch" aria-checked={!light} className="flex w-full items-center justify-between" onClick={() => run(db.settings.put({ key: 'theme', value: light ? 'dark' : 'light' }))}>
        <span>Dark theme</span><span className={`flex h-7 w-12 rounded-full p-1 ${light ? 'justify-start bg-line' : 'justify-end bg-indigo-500'}`}><span className="h-5 w-5 rounded-full bg-white" /></span></button>
      {app.installed ? <button disabled className={disabled + ' border-emerald-500 bg-emerald-500/10 text-emerald-500'}><Check />App Installed</button>
        : app.install ? <button className={btn + ' w-full'} onClick={() => run(app.install!())}>Install App</button>
        : <><button disabled className={disabled + ' border-line text-muted'}>Install App</button><p className="text-sm text-muted">Tap browser menu ⋮ → Add to Home screen / Install app</p></>}
    </div></Section>
    <Section title="Study Settings">
      <div className={card + ' space-y-3'}>
      <label className="block text-sm text-muted">CPALE target date (optional)<input type="date" className={box + ' text-ink'} value={d.exam}
        onChange={e => run(e.target.value ? db.settings.put({ key: 'examDate', value: e.target.value }) : db.settings.delete('examDate'))} /></label>
      <label className="block text-sm text-muted">Exam label (optional)<input className={box + ' text-ink'} value={d.label} onChange={e => run(db.settings.put({ key: 'examLabel', value: e.target.value }))} /></label>
      {d.exam && <button className={alt} onClick={() => run(db.settings.delete('examDate'))}>Remove date</button>}
      </div>
      <div className={card + ' space-y-3'}><h3 className="font-semibold">Error classifications</h3>
      {d.errors.map(e => <div key={e.id} className="flex items-center gap-2"><span className="flex-1">{e.name}</span>
        <button className={alt} onClick={() => category(e.id, e.name)}>Rename</button>
        <button className={alt + ' text-rose-500'} onClick={() => { if (confirm(`Delete "${e.name}"? Problems using it become unclassified.`)) run(db.transaction('rw', db.errorCategories, db.problems, async () => {
          await db.problems.toCollection().modify(p => { if (p.errorCategoryId === e.id) delete p.errorCategoryId })
          await db.errorCategories.delete(e.id)
        })) }}>Delete</button></div>)}
      <button className={alt} onClick={() => category(newId())}>+ Add category</button></div>
    </Section>
    <Section title="Data Management">
      <Storage />
      <Backups />
    </Section>
    <Section title="Help and Support"><div className={card + ' space-y-3'}>
      <a className={alt + ' inline-block'} href={issueUrl} target="_blank" rel="noopener noreferrer">Report a bug or send feedback</a>{' '}
      <button className={alt} onClick={() => run(navigator.clipboard.writeText(report).then(() => alert('Template copied.')))}>Copy template</button>
    <div className="space-y-1 text-center">
      <a className="inline-block rounded-xl bg-[#29abe0] px-5 py-3 font-semibold text-white" href="https://ko-fi.com/davedeocos" target="_blank" rel="noopener noreferrer">☕ Support me on Ko-fi</a>
      <p className="text-xs text-muted">Totally optional! This is one of my few projects, and there won’t be any donation-based features 😄</p>
    </div>
    </div></Section>
    <Section title="About"><div className={card + ' space-y-3 text-center'}>
      <img src="./icon-192.png" alt="" className="mx-auto h-16 w-16 rounded-2xl" />
      <div><p className="font-bold">Accounote v1.2.0</p><p className="text-sm text-muted">Your mistakes. Your progress. Your mastery.</p><p className="text-sm text-muted">Created by ZeniDV (Davenci)</p></div>
      <Legal />
    </div></Section>
  </div>
}

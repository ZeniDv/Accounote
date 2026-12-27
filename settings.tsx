import { useState } from 'react'
import { Check } from 'lucide-react'
import { readBackup } from './backup'
import { downloadBackup, restoreData } from './backupDb'
import { db } from './db'
import { newId } from './id'
import { useInstall } from './install'
import { alt, box, btn, card, run, Section } from './ui'
import { useLive } from './useLive'

export function SettingsPage({ theme }: { theme: string }) {
  const d = useLive(async () => ({ errors: await db.errorCategories.toArray(), exam: (await db.settings.get('examDate'))?.value ?? '',
    label: (await db.settings.get('examLabel'))?.value ?? '', last: (await db.settings.get('lastBackup'))?.value })).data
  const app = useInstall()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  if (!d) return null
  const work = (job: () => Promise<string>) => { setBusy(true); setMessage('Working…'); job().then(setMessage, e => setMessage(`Failed: ${(e as Error).message}`)).finally(() => setBusy(false)) }
  const restore = (file: File) => work(async () => {
    const data = await readBackup(await file.arrayBuffer())
    if (confirm('First, save a safety backup of the data now on this phone?')) await downloadBackup()
    if (!confirm(`Restore ${data.problems.length} problems and ${data.attachments.length} images? This REPLACES all data now in the app.`)) return 'Restore cancelled. Nothing changed.'
    await restoreData(data)
    return 'Restore complete.'
  })
  const category = (id: string, old = '') => { const name = prompt('Error type name', old)?.trim(); if (name) run(db.errorCategories.put({ id, name })) }
  const light = theme === 'light'
  const disabled = 'w-full rounded-xl border px-4 py-3 font-semibold flex justify-center gap-2'
  return <div className="space-y-5">
    <Section title="Theme and preferences"><div className={card + ' space-y-3'}>
      <button role="switch" aria-checked={!light} className="flex w-full items-center justify-between" onClick={() => run(db.settings.put({ key: 'theme', value: light ? 'dark' : 'light' }))}>
        <span>Dark theme</span><span className={`flex h-7 w-12 rounded-full p-1 ${light ? 'justify-start bg-line' : 'justify-end bg-indigo-500'}`}><span className="h-5 w-5 rounded-full bg-white" /></span></button>
      <label className="block text-sm text-muted">CPALE target date (optional)<input type="date" className={box + ' text-ink'} value={d.exam}
        onChange={e => run(e.target.value ? db.settings.put({ key: 'examDate', value: e.target.value }) : db.settings.delete('examDate'))} /></label>
      <label className="block text-sm text-muted">Exam label (optional)<input className={box + ' text-ink'} value={d.label} onChange={e => run(db.settings.put({ key: 'examLabel', value: e.target.value }))} /></label>
      {d.exam && <button className={alt} onClick={() => run(db.settings.delete('examDate'))}>Remove date</button>}
    </div></Section>
    <Section title="Error classifications"><div className={card + ' space-y-3'}>
      {d.errors.map(e => <div key={e.id} className="flex items-center gap-2"><span className="flex-1">{e.name}</span>
        <button className={alt} onClick={() => category(e.id, e.name)}>Rename</button>
        <button className={alt + ' text-rose-500'} onClick={() => { if (confirm(`Delete "${e.name}"? Problems using it become unclassified.`)) run(db.transaction('rw', db.errorCategories, db.problems, async () => {
          await db.problems.toCollection().modify(p => { if (p.errorCategoryId === e.id) delete p.errorCategoryId })
          await db.errorCategories.delete(e.id)
        })) }}>Delete</button></div>)}
      <button className={alt} onClick={() => category(newId())}>+ Add category</button></div></Section>
    <Section title="Data and storage"><div className={card + ' space-y-3'}>
      <p className="text-muted">Last backup: {d.last ?? 'Never'}</p>
      <button className={btn + ' w-full'} disabled={busy} onClick={() => work(async () => { await downloadBackup(); return 'Backup created. Check your Downloads.' })}>Download Backup (ZIP)</button>
      <label className="block">Restore from ZIP<input type="file" accept=".zip" disabled={busy} className="block w-full" onChange={e => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = '' }} /></label>
      <p role="status">{message}</p></div></Section>
    <div className={card + ' space-y-2'}>
      {app.installed ? <button disabled className={disabled + ' border-emerald-500 bg-emerald-500/10 text-emerald-500'}><Check />App Installed</button>
        : app.install ? <button className={btn + ' w-full'} onClick={() => run(app.install!())}>Install App</button>
        : <><button disabled className={disabled + ' border-line text-muted'}>Install App</button><p className="text-sm text-muted">Tap browser menu ⋮ → Add to Home screen / Install app</p></>}
    </div>
    <footer className="text-center text-muted"><p className="font-bold">CPA Logbook V1.1</p><p className="text-sm">Created by ZeniDV (Davenci)</p></footer>
  </div>
}

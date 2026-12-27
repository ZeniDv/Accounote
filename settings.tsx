import { useState } from 'react'
import { readBackup } from './backup'
import { downloadBackup, restoreData } from './backupDb'
import { db } from './db'
import { newId } from './id'
import { alt, box, btn, list, run, Section } from './ui'
import { useLive } from './useLive'

export function SettingsPage({ theme }: { theme: string }) {
  const d = useLive(async () => ({ errors: await db.errorCategories.toArray(), exam: (await db.settings.get('examDate'))?.value ?? '', last: (await db.settings.get('lastBackup'))?.value })).data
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
  return <div className="space-y-5">
    <Section title="Theme"><button className={btn} onClick={() => run(db.settings.put({ key: 'theme', value: theme === 'light' ? 'dark' : 'light' }))}>Use {theme === 'light' ? 'dark' : 'light'} theme</button></Section>
    <Section title="CPALE target date (optional)"><input aria-label="CPALE target date" type="date" className={box} value={d.exam}
      onChange={e => run(e.target.value ? db.settings.put({ key: 'examDate', value: e.target.value }) : db.settings.delete('examDate'))} /></Section>
    <Section title="Error types">
      <ul className={list}>{d.errors.map(e => <li key={e.id} className="flex items-center gap-2 p-2"><span className="flex-1">{e.name}</span>
        <button className={alt} onClick={() => category(e.id, e.name)}>Rename</button>
        <button className={alt} onClick={() => { if (confirm(`Delete "${e.name}"? Problems using it become unclassified.`)) run(db.transaction('rw', db.errorCategories, db.problems, async () => {
          await db.problems.toCollection().modify(p => { if (p.errorCategoryId === e.id) delete p.errorCategoryId })
          await db.errorCategories.delete(e.id)
        })) }}>Delete</button></li>)}</ul>
      <button className={alt} onClick={() => category(newId())}>Add error type</button></Section>
    <Section title="Backup and restore">
      <p className="text-muted">Last backup: {d.last ?? 'never'}. After downloading, check that the file is in Downloads and keep a copy off this phone.</p>
      <button className={btn} disabled={busy} onClick={() => work(async () => { await downloadBackup(); return 'Backup created. Check your Downloads.' })}>Download backup</button>
      <label className="block">Restore from a backup ZIP<input type="file" accept=".zip" disabled={busy} className="block w-full" onChange={e => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = '' }} /></label>
      <p role="status">{message}</p></Section>
  </div>
}

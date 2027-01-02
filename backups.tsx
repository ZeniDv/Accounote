import { useState } from 'react'
import { runAutoBackup, takeSnapshot, verifySnapshot } from './autoBackup'
import { readBackup, type Data } from './backup'
import { downloadBackup, restoreData, saveFile } from './backupDb'
import { db } from './db'
import { toast } from './toast'
import type { AutoBackup, Setting } from './types'
import { alt, btn, Pick } from './ui'
import { useLive } from './useLive'

const labels: [keyof Data, string][] = [['problems', 'Problems'], ['attachments', 'Images'], ['topics', 'Topics'], ['conceptNotes', 'Concept notes'], ['learningGaps', 'Learning gaps'], ['reviewRecords', 'Review records'], ['practiceAttempts', 'Practice attempts'], ['schedules', 'Schedules'], ['testBanks', 'Test banks']]

export function Backups() {
  const d = useLive(async () => ({ last: (await db.settings.get('lastBackup'))?.value, schedule: (await db.settings.get('autoSchedule'))?.value ?? 'manual',
    keep: (await db.settings.get('autoKeep'))?.value ?? '3', snapshots: await db.autoBackups.orderBy('createdAt').reverse().toArray(),
    now: Object.fromEntries(await Promise.all(labels.map(async ([t]) => [t, await db.table(t).count()]))) as Record<string, number> })).data
  const [preview, setPreview] = useState<{ data: Data; from: string }>()
  const [busy, setBusy] = useState(false)
  if (!d) return null
  const work = (job: () => Promise<unknown>) => { setBusy(true); job().catch(e => toast((e as Error).message, 'error')).finally(() => setBusy(false)) }
  const set = (key: Setting['key']) => (value: string) => work(async () => { await db.settings.put({ key, value }); if (await runAutoBackup()) toast('Automatic backup saved.') })
  const when = (s: AutoBackup) => new Date(s.createdAt).toLocaleString()
  return <>
    {preview && <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4"><div className="surface max-h-full w-full max-w-md space-y-2 overflow-y-auto p-4" role="alertdialog" aria-label="Restore preview">
      <p className="font-bold">Restore preview: {preview.from}</p>
      <table className="w-full text-sm"><thead><tr className="text-muted"><th className="text-left">Records</th><th>Now</th><th>After</th></tr></thead>
        <tbody>{labels.map(([t, name]) => <tr key={t}><td>{name}</td><td className="text-center">{d.now[t]}</td><td className="text-center">{preview.data[t].length}</td></tr>)}</tbody></table>
      <p className="text-sm">Restoring replaces everything now in the app, including settings. A safety snapshot of the current data is saved first.</p>
      <div className="flex gap-2"><button className={btn} disabled={busy} onClick={() => work(async () => {
        await takeSnapshot(false); await restoreData(preview.data); setPreview(undefined); toast('Restore complete.') })}>Restore</button>
        <button className={alt} onClick={() => setPreview(undefined)}>Cancel</button></div></div></div>}
    <div className="space-y-3 p-4">
      <button className={btn + ' w-full'} disabled={busy} onClick={() => work(async () => { await downloadBackup(); toast('Backup created. Check your Downloads.') })}>Download Backup (ZIP)</button>
      <p className={'text-sm ' + (d.last ? 'text-emerald-500' : 'text-amber-500')}>● {d.last ? `Last backup: ${d.last}` : 'No backup downloaded yet'}</p>
      <label className={alt + ' block cursor-pointer py-3 text-center font-semibold'}>Restore from Backup<input type="file" accept=".zip" disabled={busy} className="sr-only" onChange={e => {
        const f = e.target.files?.[0]; e.target.value = ''
        if (f) work(async () => { setPreview({ data: await readBackup(await f.arrayBuffer()), from: f.name }) }) }} /></label>
    </div>
    <details><summary className="cursor-pointer p-4 font-semibold">Local restore points ({d.snapshots.length})</summary><div className="space-y-3 px-4 pb-4">
      <Pick label="Schedule" value={d.schedule} set={set('autoSchedule')} options={[['manual', 'Manual'], ['daily', 'Daily'], ['weekly', 'Weekly']]} />
      <Pick label="Snapshots to keep" value={d.keep} set={set('autoKeep')} options={[['3', '3'], ['4', '4'], ['5', '5']]} />
      <p className="text-xs text-muted">These run only while the app is open, when one is due. They are stored in this browser, use storage space, and are lost if you clear site data, so also download a ZIP and keep it off this phone.</p>
      <p className="text-sm">Last successful snapshot: {d.snapshots[0] ? when(d.snapshots[0]) : 'none'}</p>
      <button className={alt} disabled={busy} onClick={() => work(async () => { await takeSnapshot(); toast('Snapshot saved and verified.') })}>Back up now</button>
      {d.snapshots.map(s => <div key={s.id} className="border-t border-line pt-2">
        <p className="text-sm">{when(s)}, {(s.size / 1048576).toFixed(2)} MB</p>
        <div className="flex gap-2">
          <button className={alt} disabled={busy} onClick={() => work(async () => setPreview({ data: await verifySnapshot(s), from: when(s) }))}>Preview restore</button>
          <button className={alt} onClick={() => saveFile(s.data, `accounote-snapshot-${s.createdAt.slice(0, 10)}.zip`)}>Download</button>
          <button className={alt + ' text-rose-500'} onClick={() => { if (confirm('Delete this snapshot?')) work(() => db.autoBackups.delete(s.id)) }}>Delete</button></div></div>)}
    </div></details>
  </>
}

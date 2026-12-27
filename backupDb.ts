import { packBackup, TABLES, type Data, type Row } from './backup'
import { db } from './db'
import { localDate } from './dates'

export async function downloadBackup() {
  const data = {} as Data
  await db.transaction('r', db.tables, async () => { for (const t of TABLES) data[t] = await db.table(t).toArray() })
  // Read image bytes after the transaction: it would close while waiting.
  for (const a of data.attachments) a.bytes = new Uint8Array(await (a.blob as Blob).arrayBuffer())
  const url = URL.createObjectURL(new Blob([await packBackup(data) as BlobPart], { type: 'application/zip' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: `cpa-logbook-backup-${localDate()}-${Date.now()}.zip` })
  document.body.append(link); link.click(); link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  await db.settings.put({ key: 'lastBackup', value: `${localDate()} ${new Date().toTimeString().slice(0, 5)}` })
}
/** Replaces everything in one transaction, so a failure keeps the current data. */
export async function restoreData(data: Data) {
  const attachments: Row[] = data.attachments.map(({ bytes, ...a }) => ({ ...a, blob: new Blob([bytes], { type: a.mimeType }) }))
  await db.transaction('rw', db.tables, async () => {
    for (const t of TABLES) { await db.table(t).clear(); await db.table(t).bulkAdd(t === 'attachments' ? attachments : data[t]) }
  })
}

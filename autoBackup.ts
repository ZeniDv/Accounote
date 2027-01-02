import { isDue, sha256, toPrune, type AutoSchedule } from './autoRules'
import { packBackup, readBackup } from './backup'
import { collect } from './backupDb'
import { db } from './db'
import { localDate } from './dates'
import { newId } from './id'
import type { AutoBackup } from './types'

export async function verifySnapshot(s: AutoBackup) {
  if (await sha256(s.data) !== s.sha256) throw new Error('This snapshot is damaged.')
  return readBackup(s.data)
}
/** Saves a snapshot and verifies what was stored. Older ones are pruned only after that succeeds. */
export async function takeSnapshot(prune = true) {
  const data = await packBackup(await collect())
  const id = newId()
  await db.autoBackups.add({ id, createdAt: new Date().toISOString(), size: data.length, sha256: await sha256(data), data })
  try { await verifySnapshot((await db.autoBackups.get(id))!) }
  catch (e) { await db.autoBackups.delete(id); throw e }
  if (prune) {
    const keep = Number((await db.settings.get('autoKeep'))?.value ?? 3)
    await db.autoBackups.bulkDelete(toPrune(await db.autoBackups.toArray(), keep))
  }
}
let running = false
export async function runAutoBackup() {
  if (running) return false
  running = true
  try {
    const schedule = ((await db.settings.get('autoSchedule'))?.value ?? 'manual') as AutoSchedule
    const last = await db.autoBackups.orderBy('createdAt').last()
    if (!isDue(schedule, last?.createdAt, localDate())) return false
    // An empty app must never push good snapshots out.
    if (!await db.problems.count() && !await db.conceptNotes.count() && !await db.testBanks.count()) return false
    await takeSnapshot()
    return true
  } finally { running = false }
}

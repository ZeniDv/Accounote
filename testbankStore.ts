import { db } from './db'
import { newId } from './id'
import { FORMAT, readJson, validate, type BankData } from './testbank'

/** Saves a checked bank and keeps the imported text exactly as it was, in its own record. */
export async function saveImportedBank(original: string) {
  const data = readJson(original) as BankData
  const bad = validate(data).filter(i => i.level === 'error')
  if (bad.length) throw new Error(`${bad.length} errors must be fixed first. ${bad[0].where}: ${bad[0].message}`)
  const at = new Date().toISOString(), id = newId(), base = { createdAt: at, updatedAt: at }
  await db.transaction('rw', db.testBanks, db.testBankSources, async () => {
    await db.testBanks.add({ ...base, id, title: data.title, subject: data.subject, format: FORMAT, data })
    await db.testBankSources.add({ ...base, id: newId(), bankId: id, text: original })
  })
  return id
}

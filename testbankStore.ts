import { db } from './db'
import { newId } from './id'
import { FORMAT, readJson, validate, type BankData } from './testbank'

const assertValid = (data: BankData) => {
  const bad = validate(data).filter(i => i.level === 'error')
  if (bad.length) throw new Error(`${bad.length} errors must be fixed first. ${bad[0].where}: ${bad[0].message}`)
}
/** Saves a checked bank and keeps the imported text exactly as it was, in its own record. `edited` is the reviewed version, if changed. */
export async function saveImportedBank(original: string, edited?: BankData) {
  const data = edited ?? readJson(original) as BankData
  assertValid(data)
  const at = new Date().toISOString(), id = newId(), base = { createdAt: at, updatedAt: at }
  await db.transaction('rw', db.testBanks, db.testBankSources, async () => {
    await db.testBanks.add({ ...base, id, title: data.title, subject: data.subject, format: FORMAT, data })
    await db.testBankSources.add({ ...base, id: newId(), bankId: id, text: original })
  })
  return id
}
/** Changes the saved bank only; the original import is never rewritten. */
export async function updateBank(id: string, data: BankData) {
  assertValid(data)
  if (!await db.testBanks.update(id, { data, title: data.title, subject: data.subject, updatedAt: new Date().toISOString() })) throw new Error('That test bank no longer exists.')
}
export const originalText = async (bankId: string) => (await db.testBankSources.where('bankId').equals(bankId).first())?.text
export async function duplicateBank(id: string) {
  const bank = await db.testBanks.get(id)
  if (!bank) throw new Error('That test bank no longer exists.')
  const at = new Date().toISOString(), copy = newId(), title = `${bank.title} (copy)`
  await db.transaction('rw', db.testBanks, db.testBankSources, async () => {
    await db.testBanks.add({ ...bank, id: copy, title, data: { ...bank.data, title }, createdAt: at, updatedAt: at })
    const source = await db.testBankSources.where('bankId').equals(id).first()
    if (source) await db.testBankSources.add({ ...source, id: newId(), bankId: copy, createdAt: at, updatedAt: at })
  })
  return copy
}
export const deleteBank = (id: string) => db.transaction('rw', db.testBanks, db.testBankSources, async () => {
  await db.testBankSources.where('bankId').equals(id).delete()
  await db.testBanks.delete(id)
})

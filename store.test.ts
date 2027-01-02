import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('save, edit, duplicate and delete keep the original import', async () => {
  const { db } = await import('./db')
  const { sample, readJson } = await import('./testbank')
  const store = await import('./testbankStore')
  await db.open()
  const id = await store.saveImportedBank(sample)
  const data = readJson(sample) as any
  await store.updateBank(id, { ...data, title: 'Renamed' })
  assert.equal((await db.testBanks.get(id))!.title, 'Renamed')
  assert.equal(await store.originalText(id), sample)
  await assert.rejects(store.updateBank(id, { ...data, title: '' }), /errors must be fixed/)
  const copy = await store.duplicateBank(id)
  await store.deleteBank(id)
  assert.equal(await db.testBanks.count(), 1)
  assert.equal(await db.testBankSources.count(), 1)
  assert.equal(await store.originalText(copy), sample)
  db.close()
})

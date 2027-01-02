import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import Dexie from 'dexie'

// Frozen copies of the schemas in app versions up to 1.8.0. Never edit them.
const v1 = {
  subjects: 'id, order', topics: 'id, subjectId',
  problems: 'id, subjectId, topicId, attemptStatus, masteryStatus, nextReviewDate, createdAt, updatedAt, *tagIds, *conceptIds',
  attachments: 'id, problemId', conceptNotes: 'id, subjectId, topicId',
  conceptCheckpoints: 'id, conceptId, &[conceptId+number]', learningGaps: 'id, subjectId, topicId, problemId, conceptId, status',
  reviewRecords: 'id, problemId, localDate', practiceSessions: 'id, createdAt',
  practiceAttempts: 'id, sessionId, problemId', tags: 'id, &name', errorCategories: 'id, &name', settings: 'key',
}

test('a 1.8.0 database upgrades to version 3 and test banks keep the original text', async () => {
  const old = new Dexie('cpa-logbook')
  old.version(1).stores(v1)
  old.version(2).stores({ autoBackups: 'id, createdAt', schedules: 'id, problemId' })
  await old.open()
  const rows: Record<string, object> = { problems: { id: 'p', topicId: 't', tagIds: [], conceptIds: [] }, attachments: { id: 'a', problemId: 'p', blob: new Uint8Array([9]) },
    autoBackups: { id: 'b', createdAt: '2027-01-01', data: new Uint8Array([1]) }, schedules: { id: 's', name: 'n' }, practiceSessions: { id: 'm', problemIds: ['p'], mock: [] }, settings: { key: 'theme', value: 'dark' } }
  for (const [table, row] of Object.entries(rows)) await old.table(table).add(row)
  old.close()

  const { db } = await import('./db')
  await db.open()
  assert.equal(db.verno, 3)
  for (const [table, row] of Object.entries(rows)) assert.deepEqual(await db.table(table).toArray(), [row], table)
  assert.equal(await db.testBanks.count(), 0)

  const { sample } = await import('./testbank')
  const { saveImportedBank } = await import('./testbankStore')
  const original = `Here it is:\n${sample}\n`
  const id = await saveImportedBank(original)
  assert.equal((await db.testBankSources.where('bankId').equals(id).first())?.text, original)
  assert.equal(await db.problems.count(), 1)   // the error log is untouched
  await assert.rejects(saveImportedBank('{"accounoteTestBank":1}'), /errors must be fixed/)
  assert.equal(await db.testBanks.count(), 1)
  db.close()
})

import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import Dexie from 'dexie'

// Frozen copy of the version 1 schema that existing phones have. Never edit it.
const v1 = {
  subjects: 'id, order', topics: 'id, subjectId',
  problems: 'id, subjectId, topicId, attemptStatus, masteryStatus, nextReviewDate, createdAt, updatedAt, *tagIds, *conceptIds',
  attachments: 'id, problemId', conceptNotes: 'id, subjectId, topicId',
  conceptCheckpoints: 'id, conceptId, &[conceptId+number]', learningGaps: 'id, subjectId, topicId, problemId, conceptId, status',
  reviewRecords: 'id, problemId, localDate', practiceSessions: 'id, createdAt',
  practiceAttempts: 'id, sessionId, problemId', tags: 'id, &name', errorCategories: 'id, &name', settings: 'key',
}
const rows: Record<string, object> = {
  subjects: { id: 's', order: 0 }, topics: { id: 't', subjectId: 's' }, problems: { id: 'p', topicId: 't', tagIds: [], conceptIds: [], streak: 2 },
  attachments: { id: 'a', problemId: 'p', blob: new Uint8Array([1, 2, 3]) }, conceptNotes: { id: 'c', topicId: 't' },
  conceptCheckpoints: { id: 'k', conceptId: 'c', number: 1, answer: 'x' }, learningGaps: { id: 'g', topicId: 't' },
  reviewRecords: { id: 'r', problemId: 'p' }, practiceSessions: { id: 'ps', problemIds: ['p'] }, practiceAttempts: { id: 'pa', sessionId: 'ps' },
  tags: { id: 'tg', name: 'n' }, errorCategories: { id: 'e', name: 'n' }, settings: { key: 'theme', value: 'light' },
}

test('upgrading version 1 to the current version keeps every record, then restore keeps auto backups', async () => {
  const old = new Dexie('cpa-logbook')
  old.version(1).stores(v1)
  await old.open()
  for (const [table, row] of Object.entries(rows)) await old.table(table).add(row)
  old.close()

  const { db } = await import('./db')
  await db.open()
  assert.equal(db.verno, 3)
  for (const [table, row] of Object.entries(rows)) assert.deepEqual(await db.table(table).toArray(), [row], table)
  assert.equal(await db.schedules.count(), 0)

  await db.autoBackups.add({ id: 'b', createdAt: '2027-01-01', size: 0, sha256: '', data: new Uint8Array() })
  const { restoreData } = await import('./backupDb')
  const { TABLES } = await import('./backup')
  await restoreData(Object.fromEntries(TABLES.map(t => [t, []])) as any)
  assert.equal(await db.problems.count(), 0)
  assert.equal(await db.autoBackups.count(), 1)
  const kept = await db.autoBackups.toArray()

  // A backup with different contents replaces the records but still leaves auto backups alone.
  const other = Object.fromEntries(TABLES.map(t => [t, []])) as any
  other.subjects = [{ id: 'other', order: 0 }]
  other.tags = [{ id: 'tg2', name: 'different' }]
  await restoreData(other)
  assert.deepEqual(await db.subjects.toArray(), other.subjects)
  assert.deepEqual(await db.tags.toArray(), other.tags)
  assert.deepEqual(await db.autoBackups.toArray(), kept)
  db.close()
})

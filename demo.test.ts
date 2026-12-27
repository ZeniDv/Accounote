import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('removing demo data keeps the user’s own records', async () => {
  const { db } = await import('./db')
  const { loadDemo, removeDemo } = await import('./demo')
  await db.open()
  await loadDemo()
  assert.equal(await db.problems.count(), 3)
  const mine = { ...(await db.problems.get('demo-problem-0'))!, id: 'mine', relatedIds: ['demo-problem-0'], conceptIds: ['demo-concept'] }
  await db.problems.add(mine)
  await removeDemo()
  const left = await db.problems.toArray()
  assert.deepEqual(left.map(p => [p.id, p.relatedIds, p.conceptIds]), [['mine', [], []]])
  assert.ok(await db.topics.get('demo-topic'))
  assert.equal(await db.conceptNotes.count() + await db.learningGaps.count(), 0)
  db.close()
})

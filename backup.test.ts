import { test } from 'node:test'
import assert from 'node:assert/strict'
import { packBackup, readBackup, TABLES, type Data } from './backup'

const sample = () => {
  const data = Object.fromEntries(TABLES.map(t => [t, []])) as unknown as Data
  data.subjects = [{ id: 's' }]
  data.topics = [{ id: 't', subjectId: 's' }]
  const text = Object.fromEntries(['title','question','myAnswer','myExplanation','correctAnswer','correctExplanation','nextReviewDate','createdAt','updatedAt','masteryStatus','attemptStatus'].map(k => [k, '₱ x']))
  data.problems = [{ ...text, id: 'p', topicId: 't', subjectId: 's', tagIds: [], conceptIds: [] }]
  data.attachments = [{ id: 'a', problemId: 'p', mimeType: 'image/webp', size: 3, bytes: new Uint8Array([1,2,3]) }]
  return data
}
test('backup round trip keeps records and image bytes', async () => {
  const out = await readBackup(await packBackup(sample()))
  assert.deepEqual(out.problems, sample().problems)
  assert.deepEqual([...out.attachments[0].bytes], [1,2,3])
})
test('restore rejects junk, broken links and bad images', async () => {
  await assert.rejects(readBackup(new Uint8Array([1,2,3])), /damaged/)
  const orphan = sample(); orphan.topics = []
  await assert.rejects(readBackup(await packBackup(orphan)), /broken link/)
  const short = sample(); short.attachments[0].size = 9
  await assert.rejects(readBackup(await packBackup(short)), /image is damaged/)
})

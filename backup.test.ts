import { test } from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import { packBackup, readBackup, TABLES, type Data } from './backup'

const sample = () => {
  const data = Object.fromEntries(TABLES.map(t => [t, []])) as unknown as Data
  data.subjects = [{ id: 's', code: 'FAR', name: 'x' }]
  data.topics = [{ id: 't', subjectId: 's', name: 'x', description: '' }]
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
test('restore rejects malformed records and drops dangling optional links', async () => {
  const bad = sample(); delete bad.topics[0].name
  await assert.rejects(readBackup(await packBackup(bad)), /malformed records: topics/)
  const loose = sample(); Object.assign(loose.problems[0], { tagIds: ['gone'], conceptIds: ['gone'], errorCategoryId: 'gone' })
  const out = await readBackup(await packBackup(loose))
  assert.deepEqual([out.problems[0].tagIds, out.problems[0].conceptIds, out.problems[0].errorCategoryId], [[], [], undefined])
})
test('a version 1 backup still restores', async () => {
  const zip = await JSZip.loadAsync(await packBackup(sample()))
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'))
  manifest.schemaVersion = 1; delete manifest.data.schedules; delete manifest.counts.schedules
  zip.file('manifest.json', JSON.stringify(manifest))
  const out = await readBackup(await zip.generateAsync({ type: 'uint8array' }))
  assert.equal(out.problems.length, 1)
  assert.deepEqual(out.schedules, [])
})
test('test banks round trip, and a version 2 backup still restores', async () => {
  const data = sample()
  data.testBanks = [{ id: 'tb', title: 'T', data: { questions: [] } }]
  data.testBankSources = [{ id: 'src', bankId: 'tb', text: ' {original} ' }]
  const out = await readBackup(await packBackup(data))
  assert.equal(out.testBankSources[0].text, ' {original} ')
  const zip = await JSZip.loadAsync(await packBackup(sample()))
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'))
  manifest.schemaVersion = 2
  for (const t of ['testBanks', 'testBankSources', 'promptProfiles']) { delete manifest.data[t]; delete manifest.counts[t] }
  zip.file('manifest.json', JSON.stringify(manifest))
  assert.deepEqual((await readBackup(await zip.generateAsync({ type: 'uint8array' }))).testBanks, [])
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialSchedule as init, review } from './scheduler'
import { buildSet, summarize } from './practice'
import { searchProblems } from './search'
import { createAutosaver } from './autosave'
import { fitWithin } from './image'

test('initial mapping', () => {
  assert.deepEqual([init('correct','2026-12-27').streak, init('correct','2026-12-27').nextReviewDate], [1,'2026-12-28'])
  assert.equal(init('incorrect','2026-12-27').masteryStatus, 'Needs Review')
  assert.equal(init('assisted','2026-12-27').streak, 0)
})
test('three due successes master, then intervals grow', () => {
  let p = init('unattempted','2027-01-01'); const gaps: string[] = []
  for (let i = 0; i < 6; i++) { p = review(p,'independent',p.nextReviewDate).next; gaps.push(p.nextReviewDate) }
  assert.deepEqual(gaps, ['2027-01-02','2027-01-05','2027-01-12','2027-01-26','2027-02-25','2027-03-27'])
  assert.equal(p.masteryStatus, 'Mastered')
  const fail = review(p,'wrong','2027-03-27').next
  assert.deepEqual([fail.streak, fail.masteryStatus, fail.nextReviewDate], [0,'Needs Review','2027-03-27'])
  assert.equal(review(p,'assisted','2027-03-27').next.masteryStatus, 'Learning')
})
test('same-day retry and early practice earn no credit', () => {
  const retry = review(init('incorrect','2027-01-01'),'independent','2027-01-01')
  assert.deepEqual([retry.counted, retry.next.streak, retry.next.nextReviewDate], [false,0,'2027-01-01'])
  const early = review(init('correct','2027-01-01'),'independent','2027-01-01')
  assert.deepEqual([early.counted, early.next.streak, early.next.nextReviewDate], [false,1,'2027-01-02'])
})
const problem = (id: string, extra = {}) => ({ ...init('unattempted','2027-01-01'), id, title: id, question: 'lease', myAnswer: '', myExplanation: '',
  correctAnswer: '', correctExplanation: '', topicId: 't', subjectId: 's', conceptIds: [], tagIds: [], createdAt: id, updatedAt: id, ...extra }) as any
test('search, sets, summary', () => {
  const list = [problem('a'), problem('b', { difficulty: 'Hard' })]
  assert.equal(searchProblems(list, { text: 'PFRS lease' }, 'newest', new Map([['t','PFRS 16']])).length, 2)
  assert.equal(buildSet(list, { kind: 'difficult', count: 5, today: '2027-01-01' })[0].id, 'b')
  const s = summarize(2, [{ skipped: true } as any, { skipped: false, rating: 'wrong' } as any])
  assert.deepEqual([s.attempted, s.skipped, s.accuracy], [1,1,0])
  assert.equal(summarize(1, []).accuracy, null)
})
test('autosave keeps failed value; image fits', async () => {
  let fail = true; const saved: string[] = []
  const a = createAutosaver<string>(async v => { if (fail) throw 1; saved.push(v) })
  a.schedule('x'); await a.flush(); fail = false; await a.flush()
  assert.deepEqual(saved, ['x'])
  assert.deepEqual(fitWithin(2000,1000), { width: 1000, height: 500 })
})
test('past mastery is remembered after a failure', () => {
  let p = init('unattempted','2027-01-01')
  for (let i = 0; i < 3; i++) p = review(p,'independent',p.nextReviewDate).next
  const failed = { ...problem('m'), ...review(p,'wrong',p.nextReviewDate).next }
  assert.equal(failed.masteryStatus, 'Needs Review')
  assert.equal(buildSet([failed], { kind: 'mastered', count: 5, today: '2027-02-01' }).length, 1)
})
test('autosaver reports a failed value as pending until it is saved', async () => {
  let fail = true
  const a = createAutosaver<string>(async () => { if (fail) throw 1 })
  a.schedule('x'); await a.flush()
  assert.equal(a.hasPending(), true)
  fail = false; await a.flush()
  assert.equal(a.hasPending(), false)
})

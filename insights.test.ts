import { test } from 'node:test'
import assert from 'node:assert/strict'
import { problemRows } from './exportCsv'
import { rankTopics, sessionSummary } from './insights'

const p = (topicId: string, totalAttempts: number, incorrectAttempts: number, nextReviewDate: string) => ({ topicId, totalAttempts, incorrectAttempts, nextReviewDate }) as any
test('weak topics: error rate first, then overdue; healthy topics left out', () => {
  const list = [p('a', 4, 1, '2027-02-01'), p('b', 2, 1, '2027-02-01'), p('c', 4, 1, '2027-01-01'), p('d', 3, 0, '2027-02-01')]
  assert.deepEqual(rankTopics(list, '2027-01-15').map(t => t.topicId), ['b', 'c', 'a'])
})
test('session summary counts skips apart', () => {
  const s = sessionSummary([{ topicId: 'a', rating: 'wrong' }, { topicId: 'a', rating: 'independent' }, { topicId: 'b' }])
  assert.deepEqual([s.total, s.independent, s.incorrect, s.skipped, s.weakTopicIds], [3, 1, 1, 1, ['a']])
})
test('problem export has one value per column', () => {
  const [head, row] = problemRows([{ ...p('t', 1, 0, 'x'), subjectId: 's', title: 'T' }], new Map([['s', 'FAR']]))
  assert.equal(head.length, row.length)
  assert.equal(row[0], 'FAR')
})

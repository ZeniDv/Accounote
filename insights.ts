import type { Problem, Rating } from './types'
export function rankTopics(problems: Problem[], today: string) {
  return [...new Set(problems.map(p => p.topicId))].map(topicId => {
    const mine = problems.filter(p => p.topicId === topicId)
    const attempts = mine.reduce((n, p) => n + p.totalAttempts, 0), errors = mine.reduce((n, p) => n + p.incorrectAttempts, 0)
    return { topicId, attempts, errors, rate: attempts ? errors / attempts : 0, overdue: mine.filter(p => p.nextReviewDate < today).length }
  }).filter(t => t.errors || t.overdue).sort((a, b) => b.rate - a.rate || b.overdue - a.overdue)
}
export interface Done { topicId: string; rating?: Rating }
export function sessionSummary(items: Done[]) {
  const is = (r: Rating) => items.filter(i => i.rating === r).length
  const missed = items.filter(i => i.rating === 'wrong' || i.rating === 'dont-understand')
  return { total: items.length, independent: is('independent'), assisted: is('assisted'), incorrect: missed.length,
    skipped: items.filter(i => !i.rating).length, weakTopicIds: [...new Set(missed.map(i => i.topicId))] }
}

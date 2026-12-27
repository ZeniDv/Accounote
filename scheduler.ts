import type { AttemptStatus, Problem, Rating } from './types'
import { addDays } from './dates'

export const INTERVALS = [1, 3, 7, 14, 30]
export type Schedule = Pick<Problem,'attemptStatus'|'masteryStatus'|'streak'|'intervalIndex'|'nextReviewDate'|'lastReviewDate'|'lastMissDate'|'masteredAt'|'totalAttempts'|'independentSuccesses'|'assistedSuccesses'|'incorrectAttempts'>

export function initialSchedule(status: AttemptStatus, today: string): Schedule {
  const base: Schedule = { attemptStatus: status, masteryStatus: 'Unattempted', streak: 0, intervalIndex: 0, nextReviewDate: today,
    lastReviewDate: undefined, lastMissDate: undefined, masteredAt: undefined, totalAttempts: 0, independentSuccesses: 0, assistedSuccesses: 0, incorrectAttempts: 0 }
  if (status === 'unattempted') return base
  const tried = { ...base, totalAttempts: 1, lastReviewDate: today }
  if (status === 'incorrect') return { ...tried, masteryStatus: 'Needs Review', incorrectAttempts: 1, lastMissDate: today }
  const next = { ...tried, masteryStatus: 'Learning' as const, nextReviewDate: addDays(today, 1) }
  return status === 'correct' ? { ...next, streak: 1, independentSuccesses: 1 } : { ...next, assistedSuccesses: 1 }
}

export function review(p: Schedule, rating: Rating, today: string): { next: Schedule; counted: boolean } {
  const n: Schedule = { ...p, totalAttempts: p.totalAttempts + 1, lastReviewDate: today }
  if (rating === 'wrong' || rating === 'dont-understand') return { counted: true, next: { ...n,
    attemptStatus: 'incorrect', masteryStatus: 'Needs Review', streak: 0, intervalIndex: 0,
    nextReviewDate: today, lastMissDate: today, incorrectAttempts: p.incorrectAttempts + 1 } }
  if (rating === 'assisted') return { counted: true, next: { ...n,
    attemptStatus: 'assisted', masteryStatus: 'Learning', streak: 0, intervalIndex: 0,
    nextReviewDate: addDays(today, 1), assistedSuccesses: p.assistedSuccesses + 1 } }
  n.independentSuccesses++
  n.attemptStatus = 'correct'
  // Retry right after a miss: recorded, no mastery credit, due date unchanged.
  if (p.lastMissDate === today) return { counted: false, next: n }
  // Early practice: accuracy only.
  if (p.nextReviewDate > today) return { counted: false, next: n }
  const streak = p.streak + 1
  const intervalIndex = Math.min(streak - 1, INTERVALS.length - 1)
  return { counted: true, next: { ...n, streak, intervalIndex, ...(streak >= 3 && { masteredAt: p.masteredAt ?? today }),
    masteryStatus: streak >= 3 ? 'Mastered' : 'Learning', nextReviewDate: addDays(today, INTERVALS[intervalIndex]) } }
}

import type { PracticeAttempt, Problem } from './types'
export type Kind = 'random'|'incorrect'|'due'|'difficult'|'mastered'
export interface SetOptions { kind: Kind; subjectIds?: string[]; topicIds?: string[]; count: number; today: string }
export function buildSet(list: Problem[], o: SetOptions, random = Math.random): Problem[] {
  const test: Record<Kind,(p: Problem) => boolean> = {
    random: () => true, incorrect: p => p.attemptStatus === 'incorrect', due: p => p.nextReviewDate <= o.today,
    difficult: p => p.difficulty === 'Hard', mastered: p => !!p.masteredAt || p.masteryStatus === 'Mastered' }
  const pool = list.filter(p => test[o.kind](p) && (!o.subjectIds?.length || o.subjectIds.includes(p.subjectId))
    && (!o.topicIds?.length || o.topicIds.includes(p.topicId)))
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]] }
  return pool.slice(0, o.count)
}
export function summarize(total: number, attempts: PracticeAttempt[]) {
  const done = attempts.filter(a => !a.skipped && a.rating)
  const independent = done.filter(a => a.rating === 'independent').length
  const assisted = done.filter(a => a.rating === 'assisted').length
  return { total, attempted: done.length, skipped: attempts.filter(a => a.skipped).length, independent, assisted,
    incorrect: done.length - independent - assisted,
    accuracy: done.length ? (independent + assisted) / done.length : null }
}

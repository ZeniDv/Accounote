import { db } from '../db/db'
import { newId } from '../lib/id'
import type { Rating } from '../types'
import { recordReview } from './problems'

export async function startSession(problemIds: string[]) {
  const at = new Date().toISOString(), id = newId()
  await db.practiceSessions.add({ id, problemIds, createdAt: at, updatedAt: at })
  return id
}
/** Omit rating to skip. A skip never touches the schedule. */
export function recordAttempt(sessionId: string, problemId: string, answer: string, rating?: Rating) {
  return db.transaction('rw', db.practiceAttempts, db.problems, db.reviewRecords, async () => {
    if (await db.practiceAttempts.where('sessionId').equals(sessionId).filter(a => a.problemId === problemId).count()) return
    await db.practiceAttempts.add({ id: newId(), sessionId, problemId, answer, rating, skipped: !rating, createdAt: new Date().toISOString() })
    if (rating) await recordReview(problemId, rating)
  })
}
export const finishSession = (id: string) => db.practiceSessions.update(id, { finishedAt: new Date().toISOString() })

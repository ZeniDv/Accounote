import { db } from './db'
import { localDate } from './dates'
import { newId } from './id'
import { compressImage } from './image'
import { initialSchedule, review, type Schedule } from './scheduler'
import type { AttemptStatus, Problem, Rating } from './types'
import { removeProblems } from './subjects'

type Content = Omit<Problem, keyof Schedule | 'id'|'createdAt'|'updatedAt'|'subjectId'>
export type Draft = Partial<Content> & { topicId: string; question: string }

export async function createProblem(draft: Draft, status: AttemptStatus = 'unattempted') {
  const topic = await db.topics.get(draft.topicId)
  if (!topic) throw new Error('Choose a topic.')
  if (!draft.question.trim()) throw new Error('Enter the question.')
  const at = new Date().toISOString(), id = newId()
  await db.problems.add({ title: '', myAnswer: '', myExplanation: '', correctAnswer: '', correctExplanation: '', source: '', takeaway: '',
    tagIds: [], conceptIds: [], favorite: false, ...draft, ...initialSchedule(status, localDate()),
    id, subjectId: topic.subjectId, createdAt: at, updatedAt: at })
  return id
}
/** Edits never touch the schedule, except recording the first ever attempt. Attachments are separate records. */
export function updateProblem(id: string, patch: Partial<Content>, firstAttempt?: AttemptStatus) {
  return db.transaction('rw', db.problems, db.topics, async () => {
    const p = await db.problems.get(id)
    if (!p) throw new Error('Problem not found.')
    const topic = patch.topicId ? await db.topics.get(patch.topicId) : undefined
    if (patch.topicId !== undefined && !topic) throw new Error('Choose a topic.')
    await db.problems.update(id, { ...patch, ...(topic && { subjectId: topic.subjectId }),
      ...(firstAttempt && p.totalAttempts === 0 && initialSchedule(firstAttempt, localDate())), updatedAt: new Date().toISOString() })
  })
}
export const deleteProblem = (id: string) => db.transaction('rw', db.tables, () => removeProblems([id]))

export interface Feel { difficultyBefore?: string; difficultyAfter?: string }
export function recordReview(problemId: string, rating: Rating, feel: Feel = {}) {
  return db.transaction('rw', db.problems, db.reviewRecords, async () => {
    const p = await db.problems.get(problemId)
    if (!p) throw new Error('Problem not found.')
    const today = localDate(), at = new Date().toISOString()
    const { next, counted } = review(p, rating, today)
    await db.problems.update(problemId, { ...next, updatedAt: at })
    await db.reviewRecords.add({ ...feel, id: newId(), problemId, rating, reviewedAt: at, localDate: today, countedTowardMastery: counted, nextReviewDate: next.nextReviewDate })
  })
}
export async function addAttachment(problemId: string, file: Blob) {
  const { blob, width, height } = await compressImage(file)
  const at = new Date().toISOString()
  try {
    await db.attachments.add({ id: newId(), problemId, blob, mimeType: blob.type, size: blob.size, width, height, createdAt: at, updatedAt: at })
  } catch (e) {
    if (/quota/i.test(String((e as Error).name) + String((e as { inner?: Error }).inner?.name))) throw new Error('Phone storage is full. Free some space, then add the image again.')
    throw e
  }
}
export const removeAttachment = (id: string) => db.attachments.delete(id)
export async function storageNearlyFull() {
  const e = await navigator.storage?.estimate?.()
  return !!e?.quota && (e.usage ?? 0) / e.quota > 0.8
}
/** Related problems point at each other. */
export const setRelated = (a: string, b: string, linked: boolean) => db.transaction('rw', db.problems, async () => {
  for (const [from, to] of [[a, b], [b, a]]) {
    const p = await db.problems.get(from)
    if (!p || from === to) continue
    const rest = (p.relatedIds ?? []).filter(x => x !== to)
    await db.problems.update(from, { relatedIds: linked ? [...rest, to] : rest })
  }
})

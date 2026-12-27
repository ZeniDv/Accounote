import { db } from './db'
import { newId } from './id'
import type { ConceptCheckpoint, LearningGap, Problem } from './types'
const stamp = () => new Date().toISOString()

export async function createConcept(topicId: string, name: string) {
  const topic = await db.topics.get(topicId)
  if (!topic || !name.trim()) throw new Error('Choose a topic and enter a name.')
  const at = stamp(), id = newId()
  await db.conceptNotes.add({ id, topicId, subjectId: topic.subjectId, name: name.trim(), createdAt: at, updatedAt: at })
  return id
}
export const saveCheckpoint = (conceptId: string, number: number, v: Pick<ConceptCheckpoint, 'answer' | 'status'>) =>
  db.transaction('rw', db.conceptCheckpoints, db.conceptNotes, async () => {
    if (!await db.conceptNotes.get(conceptId)) return // deleted while an autosave was pending
    const old = await db.conceptCheckpoints.where('[conceptId+number]').equals([conceptId, number]).first()
    const at = stamp()
    await db.conceptCheckpoints.put({ id: old?.id ?? newId(), createdAt: old?.createdAt ?? at, updatedAt: at, conceptId, number, ...v })
  })
export const linkConcept = (problemId: string, conceptId: string) =>
  db.problems.where('id').equals(problemId).modify((p: Problem) => { if (!p.conceptIds.includes(conceptId)) p.conceptIds.push(conceptId) })
export async function renameConcept(id: string, name: string) {
  if (!name.trim()) throw new Error('Enter a name.')
  await db.conceptNotes.update(id, { name: name.trim(), updatedAt: stamp() })
}
export const unlinkConcept = (problemId: string, conceptId: string) =>
  db.problems.where('id').equals(problemId).modify((p: Problem) => { p.conceptIds = p.conceptIds.filter(c => c !== conceptId) })
export const deleteConcept = (id: string) => db.transaction('rw', db.conceptNotes, db.conceptCheckpoints, db.problems, db.learningGaps, async () => {
  await db.conceptCheckpoints.where('conceptId').equals(id).delete()
  await db.problems.where('conceptIds').equals(id).modify((p: Problem) => { p.conceptIds = p.conceptIds.filter(c => c !== id) })
  await db.learningGaps.where('conceptId').equals(id).modify((g: LearningGap) => { delete g.conceptId })
  await db.conceptNotes.delete(id)
})
export async function createGap(topicId: string, extra: Partial<LearningGap> = {}) {
  const topic = await db.topics.get(topicId)
  if (!topic) throw new Error('Choose a topic.')
  const at = stamp(), id = newId()
  await db.learningGaps.add({ concept: '', unclear: '', missingPiece: '', studyNext: '', status: 'Not Started', ...extra,
    id, topicId, subjectId: topic.subjectId, createdAt: at, updatedAt: at })
  return id
}

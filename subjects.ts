import { db } from './db'
import { newId } from './id'
const stamp = () => new Date().toISOString()
const need = (v: string) => { const t = v.trim(); if (!t) throw new Error('Enter a name.'); return t }

export async function addSubject(code: string, name: string) {
  const at = stamp(), id = newId()
  await db.subjects.add({ id, code: need(code), name: need(name), order: await db.subjects.count(), createdAt: at, updatedAt: at })
  return id
}
export const editSubject = (id: string, code: string, name: string) =>
  db.subjects.update(id, { code: need(code), name: need(name), updatedAt: stamp() })
export async function addTopic(subjectId: string, name: string, description = '') {
  const at = stamp(), id = newId()
  await db.topics.add({ id, subjectId, name: need(name), description, createdAt: at, updatedAt: at })
  return id
}
export const editTopic = (id: string, name: string, description: string) =>
  db.topics.update(id, { name: need(name), description, updatedAt: stamp() })

/** With no choice, refuses to delete a topic that still has records. */
export function deleteTopic(id: string, choice?: { moveTo: string } | { deleteAll: true }) {
  return db.transaction('rw', db.tables, async () => {
    const inTopic = [db.problems, db.conceptNotes, db.learningGaps] as const
    const counts = await Promise.all(inTopic.map(t => t.where('topicId').equals(id).count()))
    if (counts.some(Boolean)) {
      if (!choice) throw new Error(`Topic still has ${counts[0]} problems, ${counts[1]} concepts, ${counts[2]} gaps.`)
      if ('moveTo' in choice) {
        const to = await db.topics.get(choice.moveTo)
        if (!to || to.id === id) throw new Error('Choose another topic.')
        for (const t of inTopic) await db.table(t.name).where('topicId').equals(id).modify({ topicId: to.id, subjectId: to.subjectId })
      } else {
        const problems = await db.problems.where('topicId').equals(id).primaryKeys()
        const concepts = await db.conceptNotes.where('topicId').equals(id).primaryKeys()
        await db.learningGaps.where('topicId').equals(id).delete()
        await removeProblems(problems)
        await db.conceptCheckpoints.where('conceptId').anyOf(concepts).delete()
        await db.learningGaps.where('conceptId').anyOf(concepts).modify(g => { delete g.conceptId })
        await db.problems.toCollection().modify(p => { p.conceptIds = p.conceptIds.filter(c => !concepts.includes(c)) })
        await db.conceptNotes.bulkDelete(concepts)
      }
    }
    await db.topics.delete(id)
  })
}
/** Call inside a transaction over all tables. */
export async function removeProblems(ids: string[]) {
  for (const t of [db.attachments, db.reviewRecords, db.practiceAttempts, db.schedules]) await db.table(t.name).where('problemId').anyOf(ids).delete()
  await db.learningGaps.where('problemId').anyOf(ids).modify(g => { delete g.problemId })
  await db.practiceSessions.toCollection().modify(s => { s.problemIds = s.problemIds.filter(p => !ids.includes(p)) })
  await db.problems.bulkDelete(ids)
  await db.problems.toCollection().modify(p => { if (p.relatedIds) p.relatedIds = p.relatedIds.filter(x => !ids.includes(x)) })
}

import { removeProblems } from './subjects'
import { deleteConcept } from './concepts'
import { db } from './db'
import { localDate } from './dates'
import { initialSchedule } from './scheduler'

const samples: [string, string, string][] = [
  ['Demo: Straight-line depreciation', 'Equipment costs ₱100,000, has a ₱10,000 residual value and a 5-year life. What is annual straight-line depreciation?', '(100,000 − 10,000) ÷ 5 = ₱18,000'],
  ['Demo: Accounting equation', 'Assets are ₱500,000 and liabilities are ₱200,000. What is equity?', '500,000 − 200,000 = ₱300,000'],
  ['Demo: Simple interest', 'What is one year of interest on a ₱50,000 note at 8%?', '50,000 × 8% = ₱4,000'],
]
export const hasDemo = async () => !!await db.topics.get('demo-topic')

export function loadDemo() {
  return db.transaction('rw', db.tables, async () => {
    if (await hasDemo()) return
    const at = new Date().toISOString(), base = { createdAt: at, updatedAt: at }, where = { subjectId: 'subject-far', topicId: 'demo-topic' }
    if (!await db.subjects.get('subject-far')) throw new Error('The FAR subject is missing.')
    await db.topics.add({ ...base, id: 'demo-topic', subjectId: 'subject-far', name: 'Demo: Sample topic', description: 'Sample records you can remove in Settings.' })
    for (const [i, [title, question, correctAnswer]] of samples.entries())
      await db.problems.put({ ...base, ...where, ...initialSchedule('unattempted', localDate()), id: `demo-problem-${i}`, title, question, correctAnswer,
        myAnswer: '', myExplanation: '', correctExplanation: '', source: 'Sample', takeaway: '', tagIds: [], conceptIds: [], favorite: false })
    await db.conceptNotes.put({ ...base, ...where, id: 'demo-concept', name: 'Demo: Depreciation' })
    await db.learningGaps.put({ ...base, ...where, id: 'demo-gap', concept: 'Depreciation', unclear: 'Demo: why residual value is deducted', missingPiece: 'Depreciable amount', studyNext: 'PAS 16', status: 'Not Started' })
  })
}
/** Removes only sample records. Anything you added stays, and so does the demo topic if it holds your records. */
export function removeDemo() {
  return db.transaction('rw', db.tables, async () => {
    await db.learningGaps.delete('demo-gap')
    await deleteConcept('demo-concept')
    await removeProblems(samples.map((_, i) => `demo-problem-${i}`))
    const left = await Promise.all([db.problems, db.conceptNotes, db.learningGaps].map(t => db.table(t.name).where('topicId').equals('demo-topic').count()))
    if (!left.some(Boolean)) await db.topics.delete('demo-topic')
    else await db.topics.update('demo-topic', { name: 'My topic (was Demo)', description: '' })
  })
}

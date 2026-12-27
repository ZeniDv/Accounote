import type { Problem } from './types'
export interface Filters {
  text?: string; subjectId?: string; topicId?: string; attemptStatus?: Problem['attemptStatus']; masteryStatus?: Problem['masteryStatus']
  errorCategoryId?: string; difficulty?: Problem['difficulty']; favorite?: boolean; addedSince?: string; dueBy?: string
}
export type Sort = 'newest'|'oldest'|'updated'|'difficulty'|'due'|'alphabetical'
const rank = { Easy: 1, Medium: 2, Hard: 3 }
export const matches = (text: string, query: string) => query.toLowerCase().split(/\s+/).filter(Boolean).every(w => text.toLowerCase().includes(w))
/** names: id -> name, for topics, concepts and tags */
export function searchProblems(list: Problem[], f: Filters, sort: Sort, names: Map<string,string>): Problem[] {
  const words = (f.text ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  const keys = ['subjectId','topicId','attemptStatus','masteryStatus','errorCategoryId','difficulty','favorite'] as const
  const out = list.filter(p => {
    if (keys.some(k => f[k] !== undefined && p[k] !== f[k])) return false
    if (f.addedSince && p.createdAt < f.addedSince) return false
    if (f.dueBy && p.nextReviewDate > f.dueBy) return false
    const hay = [p.title, p.question, p.myAnswer, p.myExplanation, p.correctAnswer, p.correctExplanation, p.examTrap ?? '',
      ...[p.topicId, ...p.conceptIds, ...p.tagIds].map(id => names.get(id) ?? '')].join('\n').toLowerCase()
    return words.every(w => hay.includes(w))
  })
  const by: Record<Sort,(a: Problem, b: Problem) => number> = {
    newest: (a,b) => b.createdAt.localeCompare(a.createdAt), oldest: (a,b) => a.createdAt.localeCompare(b.createdAt),
    updated: (a,b) => b.updatedAt.localeCompare(a.updatedAt), due: (a,b) => a.nextReviewDate.localeCompare(b.nextReviewDate),
    difficulty: (a,b) => (rank[b.difficulty!] ?? 0) - (rank[a.difficulty!] ?? 0),
    alphabetical: (a,b) => (a.title || a.question).localeCompare(b.title || b.question),
  }
  return out.sort(by[sort])
}

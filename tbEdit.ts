// Pure editing operations on a test bank. Each returns a new object.
import { choiceList, type BankData, type Question, type Table } from './testbank'

const str = (v: unknown) => typeof v === 'string' ? v : v === undefined || v === null ? '' : JSON.stringify(v)
export const list = (d: BankData) => Array.isArray(d.questions) ? d.questions : []
export const setQuestion = (d: BankData, i: number, patch: Partial<Question>): BankData => ({ ...d, questions: list(d).map((q, n) => n === i ? { ...q, ...patch } : q) })
export const removeQuestion = (d: BankData, i: number): BankData => ({ ...d, questions: list(d).filter((_, n) => n !== i) })
export function move(d: BankData, i: number, by: number): BankData {
  const q = [...list(d)], to = i + by
  if (to < 0 || to >= q.length) return d
  ;[q[i], q[to]] = [q[to], q[i]]
  return { ...d, questions: q }
}
/** Numbers 1, 2, 3… in the current order. Nothing else changes. */
export const renumber = (d: BankData): BankData => ({ ...d, questions: list(d).map((q, i) => q && typeof q === 'object' ? { ...q, number: i + 1 } : q),
  ...(d.totalQuestions !== undefined && { totalQuestions: list(d).length }) })
export function addQuestion(d: BankData, id: string): BankData {
  const next = list(d).reduce((m, q) => Math.max(m, Number(q?.number) || 0), 0) + 1
  return { ...d, questions: [...list(d), { id, number: next, type: 'multiple-choice', text: '', choices: ['', ''], answer: '' }] }
}
/** Keeps the first, fills only its blank fields from the second, then removes the second. */
export function merge(d: BankData, keep: number, drop: number): BankData {
  const a = { ...list(d)[keep] } as unknown as Record<string, unknown>, b = list(d)[drop] as unknown as Record<string, unknown>
  for (const [k, v] of Object.entries(b)) if (k !== 'id' && k !== 'number' && (a[k] === undefined || a[k] === '')) a[k] = v
  return removeQuestion(setQuestion(d, keep, a as unknown as Question), drop)
}
const plain = (s: string) => s.toLowerCase().replace(/[*_^{}]/g, '')
const words = (q: Question) => new Set(plain([q.text, ...(Array.isArray(q.statements) ? q.statements : [])].map(str).join(' ')).match(/[a-z0-9,.]*[a-z0-9]/g) ?? [])
export interface Pair { a: number; b: number; kind: 'exact' | 'similar'; score: number }
export function findDuplicates(d: BankData): Pair[] {
  const items = list(d).map(q => !q || typeof q !== 'object' || !str(q.text).trim() ? undefined : {
    exact: plain([q.text, q.statements, choiceList(q).map(c => str(c?.text)), q.caseId].map(str).join('|')).replace(/\s+/g, ' '), words: words(q) })
  const out: Pair[] = []
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    const x = items[a], y = items[b]
    if (!x || !y) continue
    if (x.exact === y.exact) { out.push({ a, b, kind: 'exact', score: 1 }); continue }
    let same = 0
    for (const w of x.words) if (y.words.has(w)) same++
    const score = same / (x.words.size + y.words.size - same || 1)
    if (score >= 0.8) out.push({ a, b, kind: 'similar', score })
  }
  return out
}
export const pairKey = (d: BankData, p: Pair) => `${list(d)[p.a]?.id}|${list(d)[p.b]?.id}`
export const lines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean)
/** Tables as text: one row per line, cells separated by |, first line = headings, optional "# Title". Blank line between tables. */
export const tablesToText = (t: unknown) => (Array.isArray(t) ? t as Table[] : []).map(x => [...(x.title ? [`# ${x.title}`] : []), ...[x.columns ?? [], ...(x.rows ?? [])].map(r => (Array.isArray(r) ? r : [r]).join(' | '))].join('\n')).join('\n\n')
export function textToTables(text: string): Table[] | undefined {
  const out = text.split(/\n\s*\n/).map(lines).filter(x => x.length).map(block => {
    const title = block[0].startsWith('#') ? block.shift()!.slice(1).trim() : undefined
    const [columns = [], ...rows] = block.map(r => r.split('|').map(c => c.trim()))
    return { ...(title && { title }), columns, rows }
  })
  return out.length ? out : undefined
}

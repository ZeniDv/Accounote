import { letter, norm } from './importer'
import type { Problem } from './types'
export interface MockResult { problemId: string; answer: string; correct: boolean }
export const eligible = (p: Problem) => p.incorrectAttempts > 0 || p.totalAttempts === 0 || !!p.unanswered
const number = /^\s*-?\s*₱?\s*-?[\d,]*\.?\d+\s*%?\s*$/
const toNumber = (s: string) => Number(s.replace(/[₱,%\s]/g, ''))
export const answerKind = (p: Problem): 'choice' | 'number' | 'self' =>
  p.choices?.length && choiceIndex(p.correctAnswer, p.choices) >= 0 ? 'choice' : number.test(p.correctAnswer) ? 'number' : 'self'
export function choiceIndex(answer: string, choices: string[]) {
  const a = answer.trim()
  const exact = choices.findIndex(c => norm(c) === norm(a))
  if (exact >= 0) return exact
  const m = a.match(/^([A-Za-z])(?:[.)]|$)/)
  const i = m ? m[1].toUpperCase().charCodeAt(0) - 65 : -1
  return i < choices.length ? i : -1
}
/** null means the student has to mark it. A blank answer is always wrong. */
export function grade(p: Problem, answer: string): boolean | null {
  if (!answer.trim()) return false
  const kind = answerKind(p)
  if (kind === 'choice') return answer === letter(choiceIndex(p.correctAnswer, p.choices!))
  if (kind === 'number') return number.test(answer) && Math.abs(toNumber(answer) - toNumber(p.correctAnswer)) <= 0.01
  return null
}
export function shuffle<T>(list: T[], random = Math.random) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
export const score = (r: MockResult[]) => r.length ? Math.round(r.filter(x => x.correct).length / r.length * 100) : 0
export function repeated(exams: MockResult[][]) {
  const count = new Map<string, number>()
  for (const x of exams.flat()) if (!x.correct) count.set(x.problemId, (count.get(x.problemId) ?? 0) + 1)
  return [...count].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])
}

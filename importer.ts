export interface Item { subject: string; topic: string; question: string; choices: string[]; studentAnswer: string; correctAnswer: string; answerType: 'choice' | 'number' | 'text'
  explanation: string; mistakeReason: string; errorType: string; status: 'incorrect' | 'unanswered' | '' }
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')
export function itemErrors(i: Item) {
  const out: string[] = []
  if (!i.question.trim() || /^unreadable$/i.test(i.question.trim())) out.push('The question is missing or unreadable.')
  if (!i.subject.trim()) out.push('Choose a subject.')
  if (!i.topic.trim()) out.push('Enter a topic.')
  if (!i.correctAnswer.trim()) out.push('The correct answer is missing.')
  if (!i.status) out.push('Status must be incorrect or unanswered.')
  return out
}
/** Accepts the JSON object (or a bare list), with or without a code fence or surrounding words. Every entry is kept, valid or not. */
export function parseImport(text: string): Item[] {
  const clean = text.replace(/```[a-z]*/gi, '').trim()
  const starts = [clean.indexOf('{'), clean.indexOf('[')].filter(n => n >= 0)
  const from = Math.min(...starts), to = Math.max(clean.lastIndexOf('}'), clean.lastIndexOf(']'))
  if (!starts.length || to < from) throw new Error('No JSON found. Copy the whole reply from the AI.')
  let data: any
  try { data = JSON.parse(clean.slice(from, to + 1)) } catch (e) { throw new Error(`The JSON is broken or cut off: ${(e as Error).message}. Ask the AI to send it again.`) }
  const list = Array.isArray(data) ? data : data?.items
  if (!Array.isArray(list) || !list.length) throw new Error('No "items" list with questions was found.')
  const str = (v: unknown) => v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
  return list.map((x: any) => {
    const status = str(x?.status).toLowerCase(), choices = Array.isArray(x?.choices) ? x.choices.map(str).filter(Boolean) : []
    const type = str(x?.answerType).toLowerCase()
    return { subject: str(x?.subject).toUpperCase(), topic: str(x?.topic), question: str(x?.question), choices, studentAnswer: str(x?.studentAnswer), correctAnswer: str(x?.correctAnswer),
      answerType: choices.length ? 'choice' : type === 'number' ? 'number' : 'text', explanation: str(x?.explanation), mistakeReason: str(x?.mistakeReason), errorType: str(x?.errorType),
      status: status === 'incorrect' || status === 'unanswered' ? status : '' } as Item
  })
}
export const letter = (i: number) => String.fromCharCode(65 + i)
export const fullQuestion = (i: Item) => [i.question.trim(), ...i.choices.map((c, n) => `${letter(n)}. ${c.replace(/^\s*[A-Za-z][.)]\s+/, '')}`)].join('\n')
/** True for entries already in the app or earlier in the same paste. */
export function duplicates(items: Item[], existing: string[]) {
  const seen = new Set(existing.map(norm))
  return items.map(i => { const k = norm(fullQuestion(i)), dup = !!k && seen.has(k); seen.add(k); return dup })
}

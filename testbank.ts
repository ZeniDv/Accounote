// Test Bank JSON format, version 1. Pure code: parsing and checking never change what was imported.
export const FORMAT = 1
export const types = ['multiple-choice', 'true-false', 'identification', 'enumeration', 'computational', 'essay', 'short-answer', 'statement', 'situational'] as const
export const difficulties = ['easy', 'moderate', 'hard']
const needsChoices = ['multiple-choice', 'statement', 'situational']
export interface Table { title?: string; columns: string[]; rows: (string | number)[][] }
export interface Choice { key: string; text: string }
export interface Question { id: string; number: number; topic?: string; type: string; difficulty?: string; cognitive?: string; text: string; statements?: string[]; choices?: (string | Choice)[]
  answer?: string | number | boolean | string[]; explanation?: string; solution?: string; formula?: string; reference?: string; caseId?: string; tables?: Table[] }
export interface SharedCase { id: string; title?: string; text: string; tables?: Table[] }
export interface BankData { accounoteTestBank: number; title: string; subject: string; publisher?: string; topics?: string[]; description?: string; profile?: string; duration?: number
  instructions?: string; totalQuestions?: number; cases?: SharedCase[]; questions: Question[] }
export interface Issue { level: 'error' | 'warning'; where: string; message: string; index?: number }

export interface Segment { text: string; bold?: boolean; underline?: boolean; italic?: boolean; sup?: boolean; sub?: boolean }
/** **bold**, __underline__, *italic*, ^{superscript}, _{subscript}. Everything else, including HTML, stays as plain text. */
export function parseRich(input: string, style: Omit<Segment, 'text'> = {}): Segment[] {
  const pattern = /\*\*(?=\S)([\s\S]*?\S)\*\*|(?<!_)__(?=[^\s_])([\s\S]*?[^\s_])__(?!_)|(?<![*\w])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![*\w])|\^\{([^{}]*)\}|_\{([^{}]*)\}/
  const m = pattern.exec(input)
  if (!m) return input ? [{ ...style, text: input }] : []
  const key = (['bold', 'underline', 'italic', 'sup', 'sub'] as const)[[1, 2, 3, 4, 5].findIndex(i => m[i] !== undefined)]
  const inner = m.slice(1).find(x => x !== undefined) ?? ''
  return [...(m.index ? [{ ...style, text: input.slice(0, m.index) }] : []), ...parseRich(inner, { ...style, [key]: true }), ...parseRich(input.slice(m.index + m[0].length), style)]
}
export const choiceList = (q: Question): Choice[] => (Array.isArray(q.choices) ? q.choices : []).map((c, i) => typeof c === 'string' ? { key: String.fromCharCode(65 + i), text: c } : c)

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const filled = (v: unknown) => typeof v === 'string' && !!v.trim()

/** Reads the text of a file or paste. Throws only when there is no usable JSON at all. */
export function readJson(text: string): unknown {
  const clean = text.replace(/^\uFEFF/, '').trim().replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '')
  const from = clean.indexOf('{'), to = clean.lastIndexOf('}')
  if (from < 0 || to < from) throw new Error('No JSON object was found. Copy the whole reply from the AI.')
  try { return JSON.parse(clean.slice(from, to + 1)) }
  catch (e) { throw new Error(`The JSON is broken or cut off (${(e as Error).message}). Nothing was imported.`) }
}
export function validate(data: unknown, options: { requireExplanations?: boolean } = {}): Issue[] {
  const out: Issue[] = []
  let index: number | undefined   // set while one question is being checked
  const error = (where: string, message: string) => out.push({ level: 'error', where, message, ...(index !== undefined && { index }) })
  const warn = (where: string, message: string) => out.push({ level: 'warning', where, message, ...(index !== undefined && { index }) })
  if (!isObject(data)) { error('File', 'The file must contain one JSON object.'); return out }
  if (data.accounoteTestBank !== FORMAT) error('File', `"accounoteTestBank" must be the number ${FORMAT}.`)
  for (const k of ['title', 'subject']) if (!filled(data[k])) error('File', `"${k}" is required text.`)
  for (const k of ['publisher', 'description', 'profile', 'instructions']) if (data[k] !== undefined && typeof data[k] !== 'string') error('File', `"${k}" must be text.`)
  if (data.duration !== undefined && !(typeof data.duration === 'number' && data.duration > 0)) error('File', '"duration" must be a number of minutes.')
  if (data.topics !== undefined && !(Array.isArray(data.topics) && data.topics.every(t => typeof t === 'string'))) error('File', '"topics" must be a list of text.')

  const checkRich = (where: string, name: string, v: string) => {
    if (/<\/?[a-z][^>]*>/i.test(v)) warn(where, `${name} contains HTML. It will be shown as plain text and never run.`)
    const left = parseRich(v).map(s => s.text).join('')
    if (/\*\*\S|\S\*\*|(^|[^_])__[^\s_]/.test(left)) warn(where, `${name} has a formatting marker without a partner.`)
  }
  const checkTables = (where: string, tables: unknown) => {
    if (tables === undefined) return
    if (!Array.isArray(tables)) { error(where, '"tables" must be a list.'); return }
    tables.forEach((t, i) => {
      const cell = (c: unknown) => typeof c === 'string' || typeof c === 'number'
      if (!isObject(t) || !Array.isArray(t.columns) || !t.columns.length || !t.columns.every(cell) || !Array.isArray(t.rows)) error(where, `Table ${i + 1} needs "columns" and "rows".`)
      else { const width = t.columns.length; t.rows.forEach((r, n) => { if (!Array.isArray(r) || r.length !== width || !r.every(cell)) error(where, `Table ${i + 1}, row ${n + 1} needs exactly ${width} cells.`) }) }
    })
  }
  const cases = new Set<string>(), used = new Set<string>()
  if (data.cases !== undefined && !Array.isArray(data.cases)) error('File', '"cases" must be a list.')
  for (const [i, c] of (Array.isArray(data.cases) ? data.cases : []).entries()) {
    const where = `Case ${i + 1}`
    if (!isObject(c) || !filled(c.id) || !filled(c.text)) { error(where, 'A case needs an "id" and "text".'); continue }
    if (cases.has(c.id as string)) error(where, `Duplicate case ID “${c.id}”.`)
    cases.add(c.id as string); checkRich(where, 'Case text', c.text as string); checkTables(where, c.tables)
  }
  if (!Array.isArray(data.questions) || !data.questions.length) { error('File', '"questions" must be a list with at least one question.'); return out }
  const ids = new Set<string>(), numbers = new Set<number>(), texts = new Map<string, string>()
  data.questions.forEach((q: unknown, i: number) => {
    index = i
    if (!isObject(q)) { error(`Item ${i + 1}`, 'This question is not a JSON object.'); return }
    const where = typeof q.number === 'number' ? `Question ${q.number}` : `Item ${i + 1}`
    if (!filled(q.id)) error(where, '"id" is required.')
    else if (ids.has(q.id as string)) error(where, `Duplicate ID “${q.id}”.`)
    else ids.add(q.id as string)
    if (!Number.isInteger(q.number) || (q.number as number) < 1) error(where, '"number" must be a whole number starting from 1.')
    else if (numbers.has(q.number as number)) error(where, `Number ${q.number} is used twice.`)
    else numbers.add(q.number as number)
    const type = q.type as string
    if (!(types as readonly string[]).includes(type)) error(where, `Unsupported question type “${String(q.type)}”.`)
    if (!filled(q.text)) error(where, 'The question text is missing.')
    else checkRich(where, 'Question', q.text as string)
    for (const k of ['topic', 'difficulty', 'cognitive', 'explanation', 'solution', 'formula', 'reference', 'caseId']) if (q[k] !== undefined && typeof q[k] !== 'string') error(where, `"${k}" must be text.`)
    for (const k of ['explanation', 'solution']) if (typeof q[k] === 'string') checkRich(where, k, q[k] as string)
    if (filled(q.difficulty) && !difficulties.includes((q.difficulty as string).toLowerCase())) warn(where, `Difficulty “${q.difficulty}” is not easy, moderate or hard.`)
    if (q.statements !== undefined) {
      if (!Array.isArray(q.statements) || !q.statements.every(filled)) error(where, '"statements" must be a list of text.')
      else q.statements.forEach(s => checkRich(where, 'Statement', s as string))
    }
    if (type === 'statement' && !(Array.isArray(q.statements) && q.statements.length > 1)) warn(where, 'A statement item normally has at least two "statements".')
    let keys: string[] = []
    if (q.choices !== undefined) {
      if (!Array.isArray(q.choices)) error(where, '"choices" must be a list.')
      else if (!q.choices.every(c => filled(c) || (isObject(c) && filled(c.key) && filled(c.text)))) error(where, 'Every choice needs text (or a "key" and "text").')
      else {
        const list = choiceList(q as unknown as Question)
        keys = list.map(c => c.key)
        if (new Set(keys).size !== keys.length) error(where, 'Two choices have the same letter.')
        if (new Set(list.map(c => c.text.trim().toLowerCase())).size !== list.length) warn(where, 'Two choices have the same text.')
        list.forEach(c => checkRich(where, `Choice ${c.key}`, c.text))
      }
    }
    if (needsChoices.includes(type) && keys.length < 2) error(where, 'At least two choices are required.')
    const a = q.answer
    const missing = a === undefined || a === null || (typeof a === 'string' && !a.trim()) || (Array.isArray(a) && !a.length)
    if (missing) type === 'essay' ? warn(where, 'No model answer is given for this essay.') : error(where, 'The correct answer is missing.')
    else if (!['string', 'number', 'boolean'].includes(typeof a) && !(Array.isArray(a) && a.every(filled))) error(where, '"answer" must be text, a number, true or false, or a list of text.')
    else if (keys.length) { if (![a].flat().every(x => keys.includes(String(x)))) error(where, `The answer “${[a].flat().join(', ')}” does not match a choice letter (${keys.join(', ')}).`) }
    else if (type === 'true-false' && !['true', 'false'].includes(String(a).toLowerCase())) error(where, 'A true/false answer must be true or false.')
    else if (type === 'enumeration' && !Array.isArray(a)) error(where, 'An enumeration answer must be a list.')
    if (!filled(q.explanation)) (options.requireExplanations ? error : warn)(where, 'There is no explanation.')
    if (filled(q.caseId)) { used.add(q.caseId as string); if (!cases.has(q.caseId as string)) error(where, `Case “${q.caseId}” does not exist.`) }
    checkTables(where, q.tables)
    if (filled(q.text)) {
      const same = JSON.stringify([q.text, q.statements, q.choices, q.caseId]).toLowerCase().replace(/[^a-z0-9]+/g, '')
      if (texts.has(same)) warn(where, `Looks identical to ${texts.get(same)}.`); else texts.set(same, where)
    }
  })
  index = undefined
  const order = data.questions.map((q: unknown) => isObject(q) ? q.caseId : undefined)
  for (const id of used) { const at = order.flatMap((c, i) => c === id ? [i] : []); if (at.length && at[at.length - 1] - at[0] !== at.length - 1) warn('File', `Questions of case “${id}” are not next to each other.`) }
  const sorted = [...numbers].sort((a, b) => a - b)
  if (sorted.some((n, i) => n !== i + 1)) warn('File', 'Question numbers are not continuous from 1.')
  for (const id of cases) if (!used.has(id)) warn('File', `Case “${id}” is not used by any question.`)
  if (data.totalQuestions !== undefined && data.totalQuestions !== data.questions.length) warn('File', `"totalQuestions" says ${String(data.totalQuestions)}, but the file has ${data.questions.length}.`)
  return out
}
export function summarize(data: unknown) {
  const list = isObject(data) && Array.isArray(data.questions) ? data.questions.filter(isObject) : []
  const count = (key: string) => [...list.reduce((m, q) => { const v = typeof q[key] === 'string' && q[key] ? (q[key] as string).toLowerCase() : 'not set'; return m.set(v, (m.get(v) ?? 0) + 1) }, new Map<string, number>())]
  return { title: isObject(data) && typeof data.title === 'string' ? data.title : 'Untitled', total: list.length, byType: count('type'), byDifficulty: count('difficulty'),
    cases: isObject(data) && Array.isArray(data.cases) ? data.cases.length : 0 }
}
export const sample = JSON.stringify({ accounoteTestBank: 1, title: 'Sample Test Bank', subject: 'FAR', duration: 10,
  cases: [{ id: 'c1', title: 'Equipment', text: 'A company bought equipment on January 1.', tables: [{ columns: ['Item', 'Amount'], rows: [['Cost', '₱100,000'], ['Residual value', '₱10,000'], ['Life in years', 5]] }] }],
  questions: [
    { id: 'q1', number: 1, type: 'computational', difficulty: 'easy', caseId: 'c1', text: 'What is the **annual** straight-line depreciation?', choices: ['₱18,000', '₱20,000', '₱22,000'], answer: 'A', explanation: '(100,000 − 10,000) ÷ 5 = 18,000' },
    { id: 'q2', number: 2, type: 'statement', difficulty: 'moderate', caseId: 'c1', text: 'Which statements are __correct__?', statements: ['Residual value reduces the depreciable amount.', 'Depreciation stops *only* when the asset is sold.'], choices: ['I only', 'II only', 'I and II'], answer: 'A', explanation: 'Depreciation can also stop when the asset is fully depreciated or held for sale.' },
  ] }, null, 2)

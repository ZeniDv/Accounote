import { memo, useMemo, useState } from 'react'
import { newId } from './id'
import { addQuestion, findDuplicates, lines, list, merge, move, pairKey, removeQuestion, renumber, setQuestion, tablesToText, textToTables, type Pair } from './tbEdit'
import { choiceList, difficulties, types, validate, type BankData, type Issue, type Question, type SharedCase } from './testbank'
import { alt, box, btn, card, Pick } from './ui'

const s = (v: unknown) => typeof v === 'string' ? v : v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
const PAGE = 20

function Text({ label, value, set, rows = 1 }: { label: string; value: unknown; set: (v: string) => void; rows?: number }) {
  return <label className="block text-xs text-muted">{label}<textarea rows={rows} className={box + ' text-sm text-ink'} value={s(value)} onChange={e => set(e.target.value)} /></label>
}
/** Commits when you leave the box, so typing is never reformatted. */
function Lines({ label, value, commit, rows = 3 }: { label: string; value: string; commit: (v: string) => void; rows?: number }) {
  return <label className="block text-xs text-muted">{label}<textarea key={value} rows={rows} className={box + ' font-mono text-sm text-ink'} defaultValue={value} onBlur={e => { if (e.target.value !== value) commit(e.target.value) }} /></label>
}

interface CardProps { q: Question; index: number; issues: Issue[]; cases: SharedCase[]; patch: (i: number, p: Partial<Question>) => void; act: (i: number, what: 'up' | 'down' | 'delete') => void }
const QuestionCard = memo(function QuestionCard({ q, index, issues, cases, patch, act }: CardProps) {
  const [open, setOpen] = useState(false)
  const bad = issues.some(i => i.level === 'error')
  const border = bad ? ' border-rose-500' : issues.length ? ' border-amber-500' : ''
  if (!q || typeof q !== 'object') return <div className={card + border}><p className="text-sm text-rose-500">Item {index + 1} is not a question: {s(q)}</p><button className={alt} onClick={() => act(index, 'delete')}>Delete</button></div>
  const set = (p: Partial<Question>) => patch(index, p)
  const choices = choiceList(q), plain = !Array.isArray(q.choices) || q.choices.every(c => typeof c === 'string')
  const save = (next: { key: string; text: string }[]) => set({ choices: plain ? next.map(c => s(c.text)) : next })
  return <div className={card + ' space-y-2' + border}>
    <button className="w-full text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span className="block text-xs text-muted">{s(q.number)}. {s(q.type)}{q.difficulty ? `, ${s(q.difficulty)}` : ''}{q.caseId ? `, case ${s(q.caseId)}` : ''}</span>
      <span className={open ? 'block whitespace-pre-wrap' : 'line-clamp-2'}>{s(q.text) || '(no question text)'}</span>
      <span className="block text-xs text-muted">Answer: {[q.answer].flat().map(s).join(', ') || 'missing'} · {open ? 'Close' : 'Edit'}</span></button>
    {issues.map((i, n) => <p key={n} className={'text-xs ' + (i.level === 'error' ? 'text-rose-500' : 'text-amber-500')}>{i.level === 'error' ? 'Error' : 'Warning'}: {i.message}</p>)}
    {open && <div className="space-y-2 border-t border-line pt-2">
      <Pick label="Type" value={s(q.type)} set={type => set({ type })} options={[...new Set([s(q.type), ...types])].map(t => [t, t])} />
      <Pick label="Difficulty" value={s(q.difficulty).toLowerCase()} set={v => set({ difficulty: v || undefined })} options={[...new Set(['', s(q.difficulty).toLowerCase(), ...difficulties])].map(d => [d, d || 'Not set'])} />
      <Text label="Question" rows={4} value={q.text} set={text => set({ text })} />
      <Lines label="Statements, one per line (I, II, III are added later)" value={Array.isArray(q.statements) ? q.statements.map(s).join('\n') : ''} commit={v => set({ statements: lines(v).length ? lines(v) : undefined })} />
      {choices.map((c, k) => <div key={k} className="flex gap-2"><span className="pt-3 font-bold">{s(c?.key)}.</span><input aria-label={`Choice ${s(c?.key)}`} className={box + ' text-sm'} value={s(c?.text)} onChange={e => save(choices.map((x, m) => m === k ? { ...x, text: e.target.value } : x))} />
        <button className={alt} aria-label={`Remove choice ${s(c?.key)}`} onClick={() => save(choices.filter((_, m) => m !== k))}>✕</button></div>)}
      <button className={alt} onClick={() => save([...choices, { key: String.fromCharCode(65 + choices.length), text: '' }])}>+ Choice</button>
      {q.type === 'enumeration' ? <Lines label="Answers, one per line" value={[q.answer ?? []].flat().map(s).join('\n')} commit={v => set({ answer: lines(v) })} />
        : <Text label={choices.length ? 'Correct answer (choice letter)' : 'Correct answer'} value={[q.answer].flat().map(s).join(', ')} set={answer => set({ answer })} />}
      <Text label="Explanation" rows={3} value={q.explanation} set={explanation => set({ explanation })} />
      <Text label="Solution" rows={3} value={q.solution} set={solution => set({ solution })} />
      <Text label="Formula" value={q.formula} set={formula => set({ formula })} />
      <Text label="Topic" value={q.topic} set={topic => set({ topic })} />
      <Text label="Cognitive level" value={q.cognitive} set={cognitive => set({ cognitive })} />
      <Text label="Reference" value={q.reference} set={reference => set({ reference })} />
      <Pick label="Shared case" value={s(q.caseId)} set={v => set({ caseId: v || undefined })} options={[...new Set(['', s(q.caseId), ...cases.map(c => s(c?.id))])].map(id => [id, id || 'None'])} />
      <Lines label="Tables: cells separated by |, first line is headings" value={tablesToText(q.tables)} commit={v => set({ tables: textToTables(v) })} rows={4} />
      <div className="flex flex-wrap gap-2"><button className={alt} onClick={() => act(index, 'up')}>Move up</button><button className={alt} onClick={() => act(index, 'down')}>Move down</button>
        <button className={alt + ' text-rose-500'} onClick={() => act(index, 'delete')}>Delete question</button></div>
    </div>}
  </div>
})

export function Editor({ data, change }: { data: BankData; change: (next: BankData | ((d: BankData) => BankData)) => void }) {
  const [page, setPage] = useState(0)
  const [show, setShow] = useState('all')
  const [search, setSearch] = useState('')
  const [pairs, setPairs] = useState<Pair[]>()
  const [ignored, setIgnored] = useState<string[]>([])
  const issues = useMemo(() => validate(data), [data])
  const byIndex = useMemo(() => { const m = new Map<number, Issue[]>(); for (const i of issues) if (i.index !== undefined) m.set(i.index, [...(m.get(i.index) ?? []), i]); return m }, [issues])
  const questions = list(data), cases = Array.isArray(data.cases) ? data.cases : []
  const none: Issue[] = useMemo(() => [], [])
  const patch = useMemo(() => (i: number, p: Partial<Question>) => change(d => setQuestion(d, i, p)), [change])
  const act = useMemo(() => (i: number, what: 'up' | 'down' | 'delete') => {
    if (what === 'delete') { if (confirm('Delete this question?')) { change(d => removeQuestion(d, i)); setPairs(undefined) } }
    else { change(d => move(d, i, what === 'up' ? -1 : 1)); setPairs(undefined) }
  }, [change])
  const visible = questions.map((q, i) => [q, i] as const).filter(([q, i]) => (show === 'all' || byIndex.get(i)?.some(x => x.level === show)) && (!search || JSON.stringify(q).toLowerCase().includes(search.toLowerCase())))
  const pages = Math.max(1, Math.ceil(visible.length / PAGE)), at = Math.min(page, pages - 1)
  const errors = issues.filter(i => i.level === 'error'), fileIssues = issues.filter(i => i.index === undefined)
  const setCase = (n: number, p: Partial<SharedCase>) => change(d => ({ ...d, cases: (d.cases ?? []).map((c, m) => m === n ? { ...c, ...p } : c) }))
  const open = (pairs ?? []).filter(p => questions[p.a] && questions[p.b] && !ignored.includes(pairKey(data, p)))
  return <div className="space-y-3">
    <div className={card + ' space-y-2'}>
      <Text label="Title" value={data.title} set={title => change(d => ({ ...d, title }))} />
      <Text label="Subject" value={data.subject} set={subject => change(d => ({ ...d, subject }))} />
      <Text label="Instructions" rows={3} value={data.instructions} set={instructions => change(d => ({ ...d, instructions }))} />
      <p className={errors.length ? 'text-rose-500' : 'text-emerald-500'}>{questions.length} questions · {errors.length} errors · {issues.length - errors.length} warnings</p>
      {fileIssues.map((i, n) => <p key={n} className={'text-xs ' + (i.level === 'error' ? 'text-rose-500' : 'text-amber-500')}>{i.where}: {i.message}</p>)}
    </div>
    {cases.length > 0 && <details className={card}><summary>Shared cases ({cases.length})</summary><div className="space-y-3 pt-2">{cases.map((c, n) => <div key={n} className="space-y-2 border-t border-line pt-2">
      <p className="text-xs text-muted">Case ID: {s(c?.id)} · used by {questions.filter(q => q?.caseId === c?.id).length}</p>
      <Text label="Case title" value={c?.title} set={title => setCase(n, { title })} /><Text label="Case" rows={4} value={c?.text} set={text => setCase(n, { text })} />
      <Lines label="Case tables" rows={4} value={tablesToText(c?.tables)} commit={v => setCase(n, { tables: textToTables(v) })} />
      <button className={alt} disabled={questions.some(q => q?.caseId === c?.id)} onClick={() => change(d => ({ ...d, cases: (d.cases ?? []).filter((_, m) => m !== n) }))}>Delete unused case</button></div>)}</div></details>}
    <button className={alt} onClick={() => change(d => ({ ...d, cases: [...(d.cases ?? []), { id: `case-${newId().slice(0, 6)}`, title: '', text: '' }] }))}>+ Shared case</button>{' '}
    <button className={alt} onClick={() => { change(renumber); setPairs(undefined) }}>Renumber 1 to {questions.length}</button>{' '}
    <button className={alt} onClick={() => { setIgnored([]); setPairs(findDuplicates(data)) }}>Find duplicates</button>
    {pairs && <div className={card + ' space-y-3'}><p className="font-bold">{open.length ? `${open.length} possible duplicate pairs` : 'No duplicates left to review'}</p>
      {open.slice(0, 20).map(p => <div key={pairKey(data, p)} className="space-y-1 border-t border-line pt-2 text-sm">
        <p className="text-amber-500">{p.kind === 'exact' ? 'Same content' : `${Math.round(p.score * 100)}% similar wording. Check the figures and conditions.`}</p>
        {[p.a, p.b].map(i => <p key={i} className="line-clamp-3">{s(questions[i].number)}. {s(questions[i].text)}</p>)}
        <div className="flex flex-wrap gap-2"><button className={alt} onClick={() => setIgnored([...ignored, pairKey(data, p)])}>Keep both</button>
          <button className={alt} onClick={() => { if (confirm('Keep the first, fill its blank fields from the second, and delete the second?')) { change(d => merge(d, p.a, p.b)); setPairs(undefined) } }}>Merge</button>
          <button className={alt} onClick={() => { if (confirm('Delete the second question?')) { change(d => removeQuestion(d, p.b)); setPairs(undefined) } }}>Remove second</button></div></div>)}</div>}
    <input aria-label="Search questions" placeholder="Search questions" className={box} value={search} onChange={e => { setSearch(e.target.value); setPage(0) }} />
    <Pick label="Show" value={show} set={v => { setShow(v); setPage(0) }} options={[['all', 'All questions'], ['error', 'With errors'], ['warning', 'With warnings']]} />
    {visible.slice(at * PAGE, at * PAGE + PAGE).map(([q, i]) => <QuestionCard key={`${q?.id}-${i}`} q={q} index={i} issues={byIndex.get(i) ?? none} cases={cases} patch={patch} act={act} />)}
    {pages > 1 && <div className="flex items-center justify-between"><button className={alt} disabled={!at} onClick={() => setPage(at - 1)}>Previous</button><span className="text-sm">Page {at + 1} of {pages}</span><button className={alt} disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</button></div>}
    <button className={btn + ' w-full'} onClick={() => { change(d => addQuestion(d, `q-${newId().slice(0, 8)}`)); setShow('all'); setSearch(''); setPage(Math.floor(questions.length / PAGE)) }}>+ Add question</button>
  </div>
}

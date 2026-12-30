import { useState } from 'react'
import { ChevronRight, Pencil } from 'lucide-react'
import { db } from './db'
import { localDate } from './dates'
import { downloadCsv } from './csv'
import { problemRows } from './exportCsv'
import { matches, searchProblems, type Filters, type Sort } from './search'
import { addSubject, addTopic, deleteTopic, editSubject, editTopic } from './subjects'
import type { Subject } from './types'
import { alt, Bar, box, btn, card, Pick, Problems, run } from './ui'
import { useLive } from './useLive'
import { toast } from './toast'

export function Library() {
  const data = useLive(async () => ({ subjects: await db.subjects.orderBy('order').toArray(), problems: await db.problems.toArray(), topics: await db.topics.toArray(), tags: await db.tags.toArray(), errors: await db.errorCategories.toArray(), concepts: await db.conceptNotes.toArray(), gaps: await db.learningGaps.toArray() })).data
  const [f, setF] = useState<Filters>({})
  const [sort, setSort] = useState<Sort>('newest')
  if (!data) return null
  const active = Object.values(f).some(v => v !== undefined && v !== '')
  const set = (k: keyof Filters) => (v: string) => setF({ ...f, [k]: v || undefined })
  const opts = (all: string, values: string[]): [string, string][] => [['', all], ...values.map(v => [v, v] as [string, string])]
  const names = new Map([...data.topics, ...data.tags, ...data.concepts].map(x => [x.id, x.name]))
  const edit = (s?: Subject) => {
    const code = prompt('Subject code', s?.code); if (!code) return
    const name = prompt('Subject name', s?.name); if (!name) return
    run(s ? editSubject(s.id, code, name) : addSubject(code, name))
  }
  return <div className="space-y-4">
    <input className={box} placeholder="Search problems, topics, concepts..." value={f.text ?? ''} onChange={e => set('text')(e.target.value)} />
    <details><summary>Filter and sort</summary>
      <div className="grid grid-cols-2 gap-2 pt-2">
        <Pick label="Subject" value={f.subjectId ?? ''} set={set('subjectId')} options={[['', 'All'], ...data.subjects.map(s => [s.id, s.code] as [string, string])]} />
        <Pick label="Attempt" value={f.attemptStatus ?? ''} set={set('attemptStatus')} options={opts('All', ['correct', 'assisted', 'incorrect', 'unattempted'])} />
        <Pick label="Mastery" value={f.masteryStatus ?? ''} set={set('masteryStatus')} options={opts('All', ['Unattempted', 'Learning', 'Needs Review', 'Mastered'])} />
        <Pick label="Difficulty" value={f.difficulty ?? ''} set={set('difficulty')} options={opts('All', ['Easy', 'Medium', 'Hard'])} />
        <Pick label="Topic" value={f.topicId ?? ''} set={set('topicId')} options={[['', 'All'], ...data.topics.map(t => [t.id, t.name] as [string, string])]} />
        <Pick label="Error type" value={f.errorCategoryId ?? ''} set={set('errorCategoryId')} options={[['', 'All'], ...data.errors.map(e => [e.id, e.name] as [string, string])]} />
        <label className="block text-sm text-muted">Added since<input type="date" className={box + ' text-ink'} value={f.addedSince ?? ''} onChange={e => set('addedSince')(e.target.value)} /></label>
        <Pick label="Sort" value={sort} set={v => setSort(v as Sort)} options={['newest', 'oldest', 'updated', 'difficulty', 'due', 'alphabetical'].map(v => [v, v])} />
        <label className="block text-sm text-muted">Due on or before<input type="date" className={box + ' text-ink'} value={f.dueBy ?? ''} onChange={e => set('dueBy')(e.target.value)} /></label>
        <button className={alt} onClick={() => setF({ ...f, favorite: f.favorite ? undefined : true })}>{f.favorite ? 'Showing favorites' : 'Show favorites'}</button>
      </div></details>
    <a className="flex items-center gap-3 rounded-xl border border-indigo-500 bg-card p-4" href="#concepts">
      <span className="flex-1"><strong className="block">Concept Library and Learning Gaps</strong><span className="text-sm text-muted">{data.concepts.length} concepts tracked</span></span>
      {data.gaps.some(g => g.status !== 'Resolved') && <span className="rounded-full bg-rose-500 px-2 text-xs text-white">{data.gaps.filter(g => g.status !== 'Resolved').length} active gaps</span>}<ChevronRight /></a>
    {(f.text ?? '').trim() && data.concepts.filter(c => matches(c.name + ' ' + (data.topics.find(t => t.id === c.topicId)?.name ?? ''), f.text!)).map(c =>
      <a key={c.id} className={card + ' block'} href={`#concept/${c.id}`}>Concept: {c.name}</a>)}
    <div className="flex flex-wrap gap-2">
      <a className={alt} href="#import">Import from AI</a>
      <button className={alt} onClick={() => downloadCsv(`accounote-problems-${localDate()}.csv`, problemRows(active ? searchProblems(data.problems, f, sort, names) : data.problems,
        new Map([...data.subjects.map(s => [s.id, s.code] as [string, string]), ...[...data.topics, ...data.errors].map(x => [x.id, x.name] as [string, string])])))}>Export {active ? 'results' : 'all problems'} as CSV</button>
      <a className={alt} href="#print/select">Print selected problems</a></div>
    {active ? <Problems items={searchProblems(data.problems, f, sort, names)} empty="Nothing matches. Clear a filter." /> : <>
      <div className="space-y-3">{data.subjects.map(s => {
        const mine = data.problems.filter(p => p.subjectId === s.id)
        const due = mine.filter(p => p.nextReviewDate <= localDate()).length
        const done = mine.filter(p => p.masteryStatus === 'Mastered').length
        return <div key={s.id} className={card + ' space-y-3'}>
          <div className="flex items-start gap-2">
            <a className="flex-1" href={`#subject/${s.id}`}><span className="rounded-full bg-indigo-500 px-3 py-1 text-sm font-bold text-white">{s.code}</span><span className="mt-2 block">{s.name}</span></a>
            <button aria-label={`Rename ${s.code}`} className="p-2 text-muted" onClick={() => edit(s)}><Pencil size={16} /></button>
            <span className="text-right text-xs"><span className="block rounded-full border border-line px-2 py-1">{mine.length} problems</span>{due > 0 && <span className="mt-1 block text-rose-500">{due} due</span>}</span>
          </div>
          <Bar label="Mastery" value={done} max={mine.length} text={`${mine.length ? Math.round((done / mine.length) * 100) : 0}% mastered`} color="bg-emerald-500" />
        </div> })}</div>
      <button className={btn + ' w-full'} onClick={() => edit()}>+ Add custom subject</button></>}
  </div>
}
export function SubjectPage({ id }: { id: string }) {
  const data = useLive(async () => ({ subject: await db.subjects.get(id), topics: await db.topics.where('subjectId').equals(id).toArray(), problems: await db.problems.where('subjectId').equals(id).toArray() }), [id]).data
  if (!data) return null
  return <div className="space-y-4">
    <h2 className="font-bold">{data.subject?.name}</h2>
    <a className={alt + ' inline-block'} href={`#concepts/${id}`}>Concepts and gaps</a>{' '}<a className={alt + ' inline-block'} href={`#print/s-${id}`}>Print progress report</a>
    {!data.topics.length && <p className="text-muted">Add a topic to start logging problems here.</p>}
    <ul className="space-y-2">{data.topics.map(t => <li key={t.id}><a className={box + ' block'} href={`#topic/${t.id}`}>{t.name}
      <span className="block text-sm text-muted">{data.problems.filter(p => p.topicId === t.id).length} problems</span></a></li>)}</ul>
    <button className={btn} onClick={() => { const n = prompt('Topic name'); if (n) run(addTopic(id, n)) }}>Add topic</button>
  </div>
}
export function TopicPage({ id }: { id: string }) {
  const data = useLive(async () => ({ topic: await db.topics.get(id), topics: await db.topics.toArray(), problems: await db.problems.where('topicId').equals(id).reverse().sortBy('createdAt'),
    concepts: await db.conceptNotes.where('topicId').equals(id).count(), gaps: await db.learningGaps.where('topicId').equals(id).count() }), [id]).data
  const [to, setTo] = useState('')
  const [compact, setCompact] = useState(true)
  if (!data?.topic) return <p className="text-muted">Topic not available.</p>
  const t = data.topic
  const leave = () => { toast('Topic deleted.'); location.hash = `subject/${t.subjectId}` }
  return <div className="space-y-4">
    <h2 className="font-bold">{t.name}</h2><p className="text-muted">{t.description}</p>
    <div className="flex gap-2"><a className={btn} href={`#log/${id}`}>Add problem here</a><a className={alt} href={`#concepts/${id}`}>Concepts</a><a className={alt} href={`#print/t-${id}`}>Study sheet</a>
      <button className={alt} onClick={() => setCompact(!compact)}>{compact ? 'Detailed view' : 'Compact view'}</button></div>
    {compact ? <Problems items={data.problems} /> : data.problems.map(p => <a key={p.id} href={`#problem/${p.id}`} className={box + ' block whitespace-pre-wrap'}>{p.question}</a>)}
    <details><summary>Manage topic</summary><div className="space-y-2 pt-2">
      <button className={alt} onClick={() => { const n = prompt('Topic name', t.name); if (!n) return; run(editTopic(id, n, prompt('Description', t.description) ?? t.description)) }}>Rename or describe</button>
      {data.problems.length + data.concepts + data.gaps > 0 && <><Pick label="Move everything to another topic, then delete this one" value={to} set={setTo}
        options={[['', 'Choose a topic'], ...data.topics.filter(x => x.id !== id).map(x => [x.id, x.name] as [string, string])]} />
        {to && <button className={alt} onClick={() => run(deleteTopic(id, { moveTo: to }).then(leave))}>Move and delete topic</button>}</>}
      <button className={alt + ' text-rose-500'} onClick={() => { if (confirm(`Permanently delete this topic, ${data.problems.length} problems, ${data.concepts} concepts and ${data.gaps} learning gaps?`)) run(deleteTopic(id, { deleteAll: true }).then(leave)) }}>Delete topic and its records</button>
    </div></details>
  </div>
}

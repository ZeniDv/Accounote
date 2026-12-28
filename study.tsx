import { useEffect, useMemo, useRef, useState } from 'react'
import { createAutosaver, type SaveState } from './autosave'
import { createConcept, createGap, deleteConcept, linkConcept, renameConcept, saveCheckpoint, unlinkConcept } from './concepts'
import { db } from './db'
import { toast } from './toast'
import type { ConceptCheckpoint, LearningGap, Problem, Understanding } from './types'
import { alt, Area, box, btn, list, Pick, run, Section } from './ui'
import { useLive } from './useLive'

const framework: [string, string[]][] = [
  ['WHAT?', ['What exactly is this concept?', 'What does each important term mean?']],
  ['WHY?', ['Why does this accounting treatment exist?', 'Why is it accounted for this way?']],
  ['WHEN?', ['When does this treatment apply?', 'When does it NOT apply?', 'What are the exceptions?']],
  ['WHAT DETERMINES IT?', ['What factors determine classification, measurement, and treatment?', 'What conditions or criteria must be satisfied?']],
  ['HOW?', ['What is the accounting process from beginning to end?']],
  ['WHAT CHANGES?', ['What accounts are affected?', 'Which accounts increase or decrease?', 'Why?', 'What journal entries are required?']],
  ['FORMULA', ['What are we calculating?', 'Why are we calculating it?', 'What does each input mean?', 'What happens if an input changes?']],
  ['EXAMPLE', ['What concept does the example demonstrate?', 'Why were those numbers used?', 'What are the journal entries?', 'What are the steps?']],
  ['CHANGE ONE THING', ['What happens if one fact or number changes?', 'What changes?', 'What stays the same?', 'Why?']],
  ['EXAM CHECK', ['Can I explain this without looking?', 'Can I solve a normal problem?', 'Which concepts can be confused with this one?', 'What are the common exam traps?', 'What fact would change the accounting treatment?']],
]
const levels: Understanding[] = ['Not Started', 'Partially Understood', 'Understood', 'Needs Clarification']

/** scope is a subject id, a topic id, or empty for everything */
export function Concepts({ scope }: { scope?: string }) {
  const d = useLive(async () => ({ topics: await db.topics.toArray(), notes: await db.conceptNotes.toArray(), gaps: await db.learningGaps.toArray() })).data
  const [topic, setTopic] = useState('')
  if (!d) return null
  const here = (x: { topicId: string; subjectId: string }) => !scope || x.topicId === scope || x.subjectId === scope
  const options: [string, string][] = [['', 'Choose a topic'], ...d.topics.filter(t => !scope || t.id === scope || t.subjectId === scope).map(t => [t.id, t.name] as [string, string])]
  return <div className="space-y-4">
    <Pick label="Topic for a new note or gap" value={topic} set={setTopic} options={options} />
    <div className="flex gap-2">
      <button className={btn} disabled={!topic} onClick={() => { const n = prompt('Concept name'); if (n) run(createConcept(topic, n).then(id => { location.hash = `concept/${id}` })) }}>New concept</button>
      <button className={btn} disabled={!topic} onClick={() => run(createGap(topic).then(id => { location.hash = `gap/${id}` }))}>New gap</button>
    </div>
    {!d.notes.filter(here).length && !d.gaps.filter(here).length && <p className="text-muted">Choose a topic above to start a concept note or record a learning gap.</p>}
    <Section title="Concept notes">{d.notes.filter(here).map(c => <a key={c.id} className={box + ' block'} href={`#concept/${c.id}`}>{c.name}</a>)}</Section>
    <Section title="Learning gaps">{d.gaps.filter(here).map(g => <a key={g.id} className={box + ' block'} href={`#gap/${g.id}`}>{g.missingPiece || g.unclear || g.concept || 'Untitled gap'}<span className="block text-sm text-muted">{g.status}</span></a>)}</Section>
  </div>
}

function Checkpoint({ conceptId, index, saved }: { conceptId: string; index: number; saved?: ConceptCheckpoint }) {
  const [v, setV] = useState({ answer: saved?.answer ?? '', status: saved?.status ?? levels[0] })
  const [state, setState] = useState<SaveState>('idle')
  const saver = useMemo(() => createAutosaver<typeof v>(x => saveCheckpoint(conceptId, index + 1, x), setState), [conceptId, index])
  const edited = useRef(false)
  // Take a saved value that arrives later, but never over something the person has typed.
  useEffect(() => { if (saved && !edited.current) setV({ answer: saved.answer, status: saved.status }) }, [saved?.updatedAt])
  useEffect(() => {
    const flushAll = async () => {
      await saver.flush()
      if (saver.hasPending()) await saver.flush()
      if (saver.hasPending()) toast('A concept answer was not saved.', 'error')
    }
    const hide = () => { if (document.visibilityState === 'hidden') flushAll() }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); flushAll() }
  }, [saver])
  const change = (next: typeof v) => { edited.current = true; setV(next); saver.schedule(next) }
  const [title, questions] = framework[index]
  return <details className="rounded-lg border border-line bg-card p-3">
    <summary className="font-bold">{index + 1}. {title} <span className="font-normal text-muted">{v.status}</span></summary>
    <div className="space-y-2 pt-2">
      <ul className="list-disc pl-5 text-sm">{questions.map(q => <li key={q}>{q}</li>)}</ul>
      <Area label="My answer" value={v.answer} set={answer => change({ ...v, answer })} />
      <Pick label="Understanding" value={v.status} set={s => change({ ...v, status: s as Understanding })} options={levels.map(l => [l, l])} />
      <p role="status" className="text-sm text-muted">{{ idle: '', saving: 'Saving…', saved: 'Saved', error: 'Not saved' }[state]}</p>
    </div></details>
}
export function ConceptPage({ id }: { id: string }) {
  const d = useLive(async () => ({ note: await db.conceptNotes.get(id), points: await db.conceptCheckpoints.where('conceptId').equals(id).toArray() }), [id]).data
  if (!d?.note) return <p className="text-muted">Concept not available.</p>
  const understood = d.points.filter(p => p.status === 'Understood').length
  return <div className="space-y-3">
    <div className="flex items-center gap-2"><h2 className="flex-1 font-bold">{d.note.name}</h2>
      <button className={alt} onClick={() => { const n = prompt('Concept name', d.note!.name); if (n) run(renameConcept(id, n)) }}>Rename</button></div>
    <p>{understood} of 10 understood</p><progress className="w-full" max={10} value={understood} />
    <p className="text-sm font-bold">READ → ASK → ANSWER → CONNECT → WHITEBOARD BLURT → PRACTICE</p>
    <p className="text-sm text-muted">If you get stuck, don't reread everything. Identify the exact missing puzzle piece, learn that piece, and reconnect it to the bigger concept.</p>
    {framework.map((_, i) => <Checkpoint key={i} conceptId={id} index={i} saved={d.points.find(p => p.number === i + 1)} />)}
    <button className={alt + ' text-rose-500'} onClick={() => { if (confirm('Delete this concept note and its answers?')) run(deleteConcept(id).then(() => { location.hash = 'concepts' })) }}>Delete concept</button>
  </div>
}

export function GapPage({ id }: { id: string }) {
  const [g, setG] = useState<LearningGap>()
  const [state, setState] = useState<SaveState>('idle')
  const d = useLive(async () => ({ topics: await db.topics.toArray(), subjects: await db.subjects.toArray(), problems: await db.problems.toArray(), notes: await db.conceptNotes.toArray() })).data
  const saver = useMemo(() => createAutosaver<LearningGap>(x => db.learningGaps.put({ ...x, updatedAt: new Date().toISOString() }), setState), [id])
  useEffect(() => {
    run(db.learningGaps.get(id).then(setG))
    const hide = () => { saver.flush() }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); saver.flush() }
  }, [id, saver])
  if (!g || !d) return null
  const change = (patch: Partial<LearningGap>) => { const next = { ...g, ...patch }; setG(next); saver.schedule(next) }
  const field = (label: string, k: 'concept' | 'unclear' | 'missingPiece' | 'studyNext') => <Area label={label} value={g[k]} set={v => change({ [k]: v } as Partial<LearningGap>)} />
  const none: [string, string] = ['', 'None']
  return <div className="space-y-3">
    <Pick label="Subject and topic" value={g.topicId} set={topicId => {
      const topic = d.topics.find(t => t.id === topicId)
      if (!topic) return toast('That topic is no longer available.', 'error')
      change({ topicId: topic.id, subjectId: topic.subjectId })
    }}
      options={d.topics.map(t => [t.id, `${d.subjects.find(s => s.id === t.subjectId)?.code}: ${t.name}`])} />
    {field('Concept', 'concept')}{field("What I don't understand", 'unclear')}{field('Exact missing puzzle piece', 'missingPiece')}{field('What I need to study next', 'studyNext')}
    <Pick label="Related problem" value={g.problemId ?? ''} set={v => change({ problemId: v || undefined })} options={[none, ...d.problems.map(p => [p.id, (p.title || p.question).slice(0, 60)] as [string, string])]} />
    <Pick label="Related concept note" value={g.conceptId ?? ''} set={v => change({ conceptId: v || undefined })} options={[none, ...d.notes.map(n => [n.id, n.name] as [string, string])]} />
    <Pick label="Status" value={g.status} set={v => change({ status: v as LearningGap['status'] })} options={['Not Started', 'Learning', 'Resolved'].map(v => [v, v])} />
    <p role="status" className="text-sm text-muted">{state === 'error' ? 'Not saved' : 'Changes save automatically.'}</p>
    {g.problemId && <a className={alt} href={`#problem/${g.problemId}`}>Open problem</a>} {g.conceptId && <a className={alt} href={`#concept/${g.conceptId}`}>Open concept</a>}
    <button className={alt + ' text-rose-500'} onClick={() => { if (confirm('Delete this gap?')) run(saver.flush().then(() => db.learningGaps.delete(id)).then(() => { location.hash = 'concepts' })) }}>Delete gap</button>
  </div>
}

export function ProblemLinks({ p }: { p: Problem }) {
  const d = useLive(async () => ({ notes: await db.conceptNotes.toArray(), gaps: await db.learningGaps.where('problemId').equals(p.id).toArray() }), [p.id]).data
  if (!d) return null
  return <Section title="Concepts and gaps">
    <ul className={list}>{d.notes.filter(n => p.conceptIds.includes(n.id)).map(n => <li key={n.id} className="flex items-center gap-2 p-2"><a className="flex-1" href={`#concept/${n.id}`}>Concept: {n.name}</a>
        <button className={alt} onClick={() => run(unlinkConcept(p.id, n.id))}>Unlink</button></li>)}
      {d.gaps.map(g => <li key={g.id}><a className="block p-3" href={`#gap/${g.id}`}>Gap: {g.missingPiece || g.unclear || 'Untitled'} ({g.status})</a></li>)}</ul>
    <Pick label="Link an existing concept" value="" set={v => { if (v) run(linkConcept(p.id, v)) }} options={[['', 'Choose'], ...d.notes.filter(n => !p.conceptIds.includes(n.id)).map(n => [n.id, n.name] as [string, string])]} />
    <button className={alt} onClick={() => { const n = prompt('Concept name'); if (n) run(createConcept(p.topicId, n).then(async c => { await linkConcept(p.id, c); location.hash = `concept/${c}` })) }}>New concept</button>{' '}
    <button className={alt} onClick={() => run(createGap(p.topicId, { problemId: p.id }).then(g => { location.hash = `gap/${g}` }))}>New learning gap</button>
  </Section>
}

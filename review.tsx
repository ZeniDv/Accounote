import { useState } from 'react'
import { createGap } from './concepts'
import { db } from './db'
import { localDate } from './dates'
import { buildSet, summarize, type Kind } from './practice'
import { recordReview } from './problems'
import { finishSession, recordAttempt, startSession } from './session'
import type { Problem, Rating } from './types'
import { alt, Area, AttachmentImage, box, btn, Pick, run, Section } from './ui'
import { useLive } from './useLive'

const ratings: [Rating, string][] = [['independent', 'Got it right independently'], ['assisted', 'Got it right but needed help'], ['wrong', 'Got it wrong'], ['dont-understand', "Still don't understand"]]

/** Saved answers are not rendered at all until revealed. */
function Card({ id, practice, onDone }: { id: string; practice?: boolean; onDone: (rating: Rating | undefined, answer: string) => Promise<unknown> }) {
  const d = useLive(async () => {
    const p = await db.problems.get(id)
    return p && { p, subject: await db.subjects.get(p.subjectId), topic: await db.topics.get(p.topicId), images: await db.attachments.where('problemId').equals(id).toArray() }
  }, [id]).data
  const [shown, setShown] = useState(false)
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  if (!d) return <p className="text-muted">Loading problem…</p>
  const { p } = d
  const done = (r?: Rating) => { setBusy(true); run(onDone(r, answer)).finally(() => setBusy(false)) }
  const show = (title: string, v: string) => v && <Section title={title}><p className={box + ' whitespace-pre-wrap break-words'}>{v}</p></Section>
  return <div className="space-y-3">
    <p className="text-sm text-muted">{d.subject?.code}, {d.topic?.name}, {p.difficulty ?? 'no difficulty'}, {p.totalAttempts} attempts</p>
    {show('Question', p.question)}
    {d.images.length > 0 && <details><summary>Attachments ({d.images.length})</summary>{d.images.map(a => <AttachmentImage key={a.id} blob={a.blob} />)}</details>}
    {practice && <Area label="My answer for this attempt" value={answer} set={setAnswer} />}
    {!shown ? <><button className={btn + ' w-full'} onClick={() => setShown(true)}>Reveal Solution</button>
      <button className={alt} disabled={busy} onClick={() => done()}>Skip</button></> : <>
      {show('Correct answer', p.correctAnswer)}{show('Correct explanation', p.correctExplanation)}{show('Previous takeaway', p.takeaway)}
      {!p.correctAnswer && !p.correctExplanation && <p className="text-muted">No solution saved yet.</p>}
      <div className="grid gap-2">{ratings.map(([r, label]) => <button key={r} disabled={busy} className={alt + ' py-3'} onClick={() => done(r)}>{label}</button>)}</div></>}
  </div>
}

export function Review() {
  const [queue, setQueue] = useState<string[]>()
  const [i, setI] = useState(0)
  const [stuck, setStuck] = useState<Problem>()
  const due = useLive(() => db.problems.where('nextReviewDate').belowOrEqual(localDate()).primaryKeys()).data
  const next = () => { setStuck(undefined); setI(i + 1) }
  if (stuck) return <div className="space-y-3"><p>Recorded. Pin down what is missing?</p>
    <button className={btn} onClick={() => run(createGap(stuck.topicId, { problemId: stuck.id }).then(g => { location.hash = `gap/${g}` }))}>Create learning gap</button>{' '}
    <a className={alt} href={`#problem/${stuck.id}`}>Link an existing one</a>{' '}<button className={alt} onClick={next}>Continue</button></div>
  if (queue && i < queue.length) return <><p className="text-muted">{i + 1} of {queue.length}</p>
    <Card key={queue[i] + i} id={queue[i]} onDone={async r => {
      if (r) await recordReview(queue[i], r)
      if (r === 'dont-understand') setStuck(await db.problems.get(queue[i]))
      else next()
    }} /></>
  return <div className="space-y-3">
    <p>{due?.length ?? 0} due today or overdue.</p>
    {!!due?.length && <button className={btn} onClick={() => { setQueue(due as string[]); setI(0) }}>Start review</button>}
    <p><a className={alt} href="#practice">Practice mode</a></p>
  </div>
}

export function Practice() {
  const d = useLive(async () => ({ problems: await db.problems.toArray(), subjects: await db.subjects.orderBy('order').toArray(), topics: await db.topics.toArray(), errors: await db.errorCategories.toArray() })).data
  const [subjectIds, setSubjects] = useState<string[]>([])
  const [topicIds, setTopics] = useState<string[]>([])
  const [kind, setKind] = useState<Kind>('random')
  const [count, setCount] = useState('10')
  const [s, setS] = useState<{ id: string; ids: string[] }>()
  const [i, setI] = useState(0)
  const attempts = useLive(async () => s ? db.practiceAttempts.where('sessionId').equals(s.id).toArray() : [], [s?.id]).data
  if (!d) return null
  if (s && i < s.ids.length) return <><p className="text-muted">{i + 1} of {s.ids.length}</p>
    <Card key={s.ids[i]} id={s.ids[i]} practice onDone={async (r, answer) => {
      await recordAttempt(s.id, s.ids[i], answer, r)
      if (i + 1 === s.ids.length) await finishSession(s.id)
      setI(i + 1)
    }} /></>
  if (s) {
    const sum = summarize(s.ids.length, attempts ?? [])
    const missed = d.problems.filter(p => attempts?.some(a => a.problemId === p.id && (a.rating === 'wrong' || a.rating === 'dont-understand')))
    const tally = (names: (string | undefined)[]) => [...new Set(names)].filter(Boolean).map(n => `${n}: ${names.filter(x => x === n).length}`).join(', ') || 'None'
    const nextDate = d.problems.filter(p => s.ids.includes(p.id)).map(p => p.nextReviewDate).sort()[0]
    return <div className="space-y-2">
      <p>Total {sum.total}, attempted {sum.attempted}, skipped {sum.skipped}</p>
      <p>Correct {sum.independent + sum.assisted} ({sum.assisted} with help), incorrect {sum.incorrect}</p>
      <p>Accuracy: {sum.accuracy === null ? 'no attempts' : `${Math.round(sum.accuracy * 100)}%`}</p>
      <p>Mistake types this session: {tally(missed.map(p => d.errors.find(e => e.id === p.errorCategoryId)?.name))}</p>
      <p>Weak topics: {tally(missed.map(p => d.topics.find(t => t.id === p.topicId)?.name))}</p>
      <p>Suggested next review: {nextDate}</p>
      <button className={btn} onClick={() => setS(undefined)}>New session</button>
    </div>
  }
  const pool = buildSet(d.problems, { kind, subjectIds, topicIds, count: Number(count), today: localDate() })
  const checks = (items: { id: string; name: string }[], on: string[], set: (v: string[]) => void) => <div className="flex flex-wrap gap-2">
    {items.map(x => <label key={x.id} className={alt}><input type="checkbox" checked={on.includes(x.id)} onChange={() => set(on.includes(x.id) ? on.filter(v => v !== x.id) : [...on, x.id])} /> {x.name}</label>)}</div>
  return <div className="space-y-3">
    <Section title="Subjects (none means all)">{checks(d.subjects.map(x => ({ id: x.id, name: x.code })), subjectIds, v => { setSubjects(v); setTopics([]) })}</Section>
    <Section title="Topics (none means all)">{checks(d.topics.filter(t => !subjectIds.length || subjectIds.includes(t.subjectId)), topicIds, setTopics)}</Section>
    <Pick label="Questions" value={kind} set={v => setKind(v as Kind)} options={[['random', 'Random'], ['incorrect', 'Incorrect'], ['due', 'Due'], ['difficult', 'Difficult'], ['mastered', 'Previously mastered']]} />
    <Pick label="How many" value={count} set={setCount} options={['5', '10', '20', '50'].map(v => [v, v])} />
    <button className={btn} disabled={!pool.length} onClick={() => run(startSession(pool.map(p => p.id)).then(id => { setI(0); setS({ id, ids: pool.map(p => p.id) }) }))}>Start practice</button>
    {!pool.length && <p className="text-muted">No problems match these choices.</p>}
  </div>
}

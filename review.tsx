import { useEffect, useState } from 'react'
import { createGap } from './concepts'
import { db } from './db'
import { localDate } from './dates'
import { buildSet, summarize, type Kind } from './practice'
import { recordReview, type Feel } from './problems'
import { sessionSummary, type Done } from './insights'
import { finishSession, recordAttempt, startSession } from './session'
import type { Problem, Rating } from './types'
import { alt, Area, AttachmentImage, box, btn, card, Pick, run, Section } from './ui'
import { useLive } from './useLive'
import { useGuard } from './guard'

const ratings: [Rating, string, string, string][] = [
  ['independent', 'Got it right independently', '+1 streak', 'border-emerald-500 text-emerald-500'], ['assisted', 'Got it right but needed help', 'reset to 1 day', 'border-amber-500 text-amber-500'],
  ['wrong', 'Got it wrong', 'due today', 'border-rose-500 text-rose-500'], ['dont-understand', "Still don't understand", 'due today + learning gap', 'border-rose-500 text-rose-500']]

/** Saved answers are not rendered at all until revealed. */
function Card({ id, practice, onDone }: { id: string; practice?: boolean; onDone: (rating: Rating | undefined, answer: string, feel: Feel) => Promise<unknown> }) {
  const d = useLive(async () => {
    const p = await db.problems.get(id)
    return p && { p, subject: await db.subjects.get(p.subjectId), topic: await db.topics.get(p.topicId), images: await db.attachments.where('problemId').equals(id).toArray() }
  }, [id]).data
  const [shown, setShown] = useState(false)
  const [answer, setAnswer] = useState('')
  const [feel, setFeel] = useState<Feel>({})
  const [busy, setBusy] = useState(false)
  if (!d) return <p className="text-muted">Loading problem…</p>
  const { p } = d
  const done = (r?: Rating) => { setBusy(true); run(onDone(r, answer, feel)).finally(() => setBusy(false)) }
  const show = (title: string, v: string) => v && <Section title={title}><p className={box + ' whitespace-pre-wrap break-words' + (title === 'Question' ? '' : ' font-mono text-sm')}>{v}</p></Section>
  const rate = (label: string, key: keyof Feel) => <Pick label={label} value={feel[key] ?? ''} set={v => setFeel({ ...feel, [key]: v || undefined })}
    options={[['', 'Not set'], ['Easy', 'Easy'], ['Medium', 'Medium'], ['Hard', 'Hard']]} />
  return <div className="space-y-3">
    <p><span className="rounded-full border border-indigo-500 px-3 py-1 text-sm">{d.subject?.code}: {d.topic?.name}</span> <span className="text-sm text-muted">{p.difficulty}, {p.totalAttempts} attempts</span></p>
    {show('Question', p.question)}
    {d.images.length > 0 && <details><summary>View Screenshot ({d.images.length})</summary>{d.images.map(a => <AttachmentImage key={a.id} blob={a.blob} />)}</details>}
    {practice && <Area label="My answer for this attempt" value={answer} set={setAnswer} />}
    {!shown ? <>{rate('How hard does it look?', 'difficultyBefore')}<button className={btn + ' w-full'} onClick={() => setShown(true)}>Reveal Solution</button>
      <button className={alt} disabled={busy} onClick={() => done()}>Skip</button></> : <>
      {p.examTrap && <div className="rounded-xl border-2 border-amber-500 p-4"><p className="font-bold text-amber-500">Exam trap</p><p className="whitespace-pre-wrap">{p.examTrap}</p></div>}
      {rate('How hard was it?', 'difficultyAfter')}
      {show('Correct answer', p.correctAnswer)}{show('Correct explanation', p.correctExplanation)}{show('Previous takeaway', p.takeaway)}
      {!p.correctAnswer && !p.correctExplanation && <p className="text-muted">No solution saved yet.</p>}
      <div className="grid gap-3">{ratings.map(([r, label, badge, tone]) => <button key={r} disabled={busy} className={card + ' flex w-full items-center justify-between gap-2 text-left ' + tone} onClick={() => done(r)}>
        <span className="font-semibold">{label}</span><span className="text-xs">{r === 'independent' && (p.nextReviewDate > localDate() || p.lastMissDate === localDate()) ? 'no streak yet' : badge}</span></button>)}</div></>}
  </div>
}

export function Review({ start }: { start?: string }) {
  const [queue, setQueue] = useState<string[]>()
  const [i, setI] = useState(0)
  const [stuck, setStuck] = useState<Problem>()
  const [done, setDone] = useState<Done[]>([])
  const topics = useLive(() => db.topics.toArray()).data
  const due = useLive(() => db.problems.where('nextReviewDate').belowOrEqual(localDate()).primaryKeys()).data
  useEffect(() => {
    if (!start || queue) return
    run(db.problems.where('nextReviewDate').belowOrEqual(localDate()).toArray().then(ps => setQueue(ps.filter(p => start === 'start' || p.topicId === start).map(p => p.id))))
  }, [start])
  useGuard(queue && i < queue.length && !stuck ? 'Leave this review? Ratings already given are saved.' : null)
  const next = () => { setStuck(undefined); setI(i + 1) }
  if (stuck) return <div className="space-y-3"><p>Recorded. Pin down what is missing?</p>
    <button className={btn} onClick={() => run(createGap(stuck.topicId, { problemId: stuck.id }).then(g => { location.hash = `gap/${g}` }))}>Create learning gap</button>{' '}
    <a className={alt} href={`#problem/${stuck.id}`}>Link an existing one</a>{' '}<button className={alt} onClick={next}>Continue</button></div>
  if (queue && i < queue.length) return <><p className="mb-3 font-bold">PROBLEM {i + 1} OF {queue.length}</p>
    <Card key={queue[i] + i} id={queue[i]} onDone={async (r, _answer, feel) => {
      const current = await db.problems.get(queue[i])
      if (r) await recordReview(queue[i], r, feel)
      setDone([...done, { topicId: current?.topicId ?? '', rating: r }])
      if (r === 'dont-understand') setStuck(await db.problems.get(queue[i]))
      else next()
    }} /></>
  const sum = sessionSummary(done)
  return <div className="space-y-3">
    {queue && done.length > 0 && <div className={card + ' space-y-1'}><h2 className="font-bold">Review session summary</h2>
      <p>{sum.total} problems: {sum.independent} independent, {sum.assisted} with help, {sum.incorrect} incorrect, {sum.skipped} skipped</p>
      <p>Topics to revisit: {sum.weakTopicIds.map(t => topics?.find(x => x.id === t)?.name).join(', ') || 'none from this session'}</p></div>}
    <p>{due?.length ?? 0} due today or overdue.</p>
    {!!due?.length && <button className={btn} onClick={() => { setQueue(due as string[]); setI(0); setDone([]) }}>Start review</button>}
    {!due?.length && <p className="text-sm text-muted">Tip: use Practice mode to keep going without changing early due dates.</p>}
    <p className="flex gap-2"><a className={alt} href="#practice">Practice mode</a><a className={alt} href="#mock">Mock exam</a></p>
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
  const [stuckIn, setStuckIn] = useState<Problem>()
  useGuard(s && i < s.ids.length && !stuckIn ? 'Leave this practice session? Your place will be lost.' : null)
  const attempts = useLive(async () => s ? db.practiceAttempts.where('sessionId').equals(s.id).toArray() : [], [s?.id]).data
  if (!d) return null
  if (stuckIn) return <div className="space-y-3"><p>Recorded. Add a learning gap for this problem?</p>
    <button className={btn} onClick={() => run(createGap(stuckIn.topicId, { problemId: stuckIn.id }).then(() => setStuckIn(undefined)))}>Create learning gap</button>{' '}
    <button className={alt} onClick={() => setStuckIn(undefined)}>Continue</button>
    <p className="text-sm text-muted">The gap is saved to Learning Gaps so you can fill it in after this session.</p></div>
  if (s && i < s.ids.length) return <><p className="mb-3 font-bold">PROBLEM {i + 1} OF {s.ids.length}</p>
    <Card key={s.ids[i]} id={s.ids[i]} practice onDone={async (r, answer, feel) => {
      await recordAttempt(s.id, s.ids[i], answer, r, feel)
      if (r === 'dont-understand') setStuckIn(await db.problems.get(s.ids[i]))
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

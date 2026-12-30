import { useState } from 'react'
import { db } from './db'
import { newId } from './id'
import { letter } from './importer'
import { answerKind, eligible, grade, repeated, score, shuffle, type MockResult } from './mock'
import { toast } from './toast'
import { alt, AttachmentImage, box, btn, card, Pick, run, Section } from './ui'
import { useLive } from './useLive'

interface State { ids: string[]; answers: Record<string, string>; marks: Record<string, boolean>; submitted: boolean }
const KEY = 'accounote-mock'
const read = (): State | undefined => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s && Array.isArray(s.ids) ? s : undefined } catch { return undefined } }

export function MockPage() {
  const [s, setS] = useState<State | undefined>(read)
  const [subject, setSubject] = useState('')
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState('10')
  const [busy, setBusy] = useState(false)
  const d = useLive(async () => ({ problems: await db.problems.toArray(), subjects: await db.subjects.orderBy('order').toArray(), topics: await db.topics.toArray(), images: await db.attachments.toArray(),
    sessions: (await db.practiceSessions.orderBy('createdAt').toArray()).filter(x => x.mock) })).data
  if (!d) return null
  const update = (next?: State) => { setS(next); try { next ? localStorage.setItem(KEY, JSON.stringify(next)) : localStorage.removeItem(KEY) } catch { /* exam stays in memory */ } }
  const list = (s?.ids ?? []).map(id => d.problems.find(p => p.id === id)).filter(p => p !== undefined)

  if (s && list.length) {
    const verdict = (id: string) => { const p = list.find(x => x.id === id)!; return grade(p, s.answers[id] ?? '') ?? s.marks[id] }
    const unmarked = list.filter(p => verdict(p.id) === undefined).length
    const results: MockResult[] = list.map(p => ({ problemId: p.id, answer: s.answers[p.id] ?? '', correct: !!verdict(p.id) }))
    const finish = () => {
      setBusy(true)
      const at = new Date().toISOString()
      run(db.practiceSessions.add({ id: newId(), problemIds: results.map(r => r.problemId), createdAt: at, updatedAt: at, finishedAt: at, mock: results })
        .then(() => { toast(`Score saved: ${score(results)}%`); update(undefined) }).finally(() => setBusy(false)))
    }
    return <div className="space-y-4">
      {s.submitted && <p className="text-xl font-bold">{unmarked ? `Mark ${unmarked} more to see your score` : `Score: ${score(results)}% (${results.filter(r => r.correct).length} of ${results.length})`}</p>}
      {list.map((p, n) => {
        const kind = answerKind(p), v = verdict(p.id), answer = s.answers[p.id] ?? ''
        const set = (x: string) => update({ ...s, answers: { ...s.answers, [p.id]: x } })
        return <div key={p.id} className={card + ' space-y-2'}>
          <p className="text-sm text-muted">Question {n + 1} of {list.length}</p><p className="whitespace-pre-wrap break-words">{p.question}</p>
          {d.images.filter(a => a.problemId === p.id).map(a => <AttachmentImage key={a.id} blob={a.blob} />)}
          {kind === 'choice' ? <div className="flex flex-wrap gap-2">{p.choices!.map((_, i) => <button key={i} disabled={s.submitted} aria-pressed={answer === letter(i)} className={(answer === letter(i) ? btn : alt) + ' min-w-12'} onClick={() => set(letter(i))}>{letter(i)}</button>)}</div>
            : <textarea aria-label={`Answer ${n + 1}`} rows={kind === 'number' ? 1 : 3} inputMode={kind === 'number' ? 'decimal' : undefined} placeholder={kind === 'number' ? 'Number only' : 'Your answer'} disabled={s.submitted} className={box} value={answer} onChange={e => set(e.target.value)} />}
          {s.submitted && <div className="space-y-2 border-t border-line pt-2">
            {v !== undefined && <p className={v ? 'text-emerald-500' : 'text-rose-500'}>{v ? 'Correct' : 'Incorrect'}</p>}
            <p className="whitespace-pre-wrap">Correct answer: {p.correctAnswer || 'none saved'}</p>
            {p.correctExplanation && <p className="whitespace-pre-wrap text-sm">{p.correctExplanation}</p>}
            {p.examTrap && <p className="text-sm text-amber-500">Exam trap: {p.examTrap}</p>}
            {grade(p, answer) === null && <div className="flex gap-2"><button className={s.marks[p.id] === true ? btn : alt} onClick={() => update({ ...s, marks: { ...s.marks, [p.id]: true } })}>I was right</button>
              <button className={s.marks[p.id] === false ? btn : alt} onClick={() => update({ ...s, marks: { ...s.marks, [p.id]: false } })}>I was wrong</button></div>}
          </div>}
        </div>
      })}
      {!s.submitted ? <button className={btn + ' w-full'} onClick={() => { const blank = list.filter(p => !s.answers[p.id]?.trim()).length; if (!blank || confirm(`${blank} unanswered. Submit anyway?`)) { update({ ...s, submitted: true }); scrollTo(0, 0) } }}>Submit exam</button>
        : <button className={btn + ' w-full'} disabled={busy || unmarked > 0} onClick={finish}>Finish and save result</button>}
      <button className={alt} onClick={() => { if (confirm('Discard this exam?')) update(undefined) }}>Discard exam</button>
    </div>
  }
  const pool = d.problems.filter(p => eligible(p) && (!subject || p.subjectId === subject) && (!topic || p.topicId === topic))
  const exams = d.sessions.map(x => x.mock!)
  return <div className="space-y-4">
    <div className={card + ' space-y-3'}>
      <Pick label="Subject" value={subject} set={v => { setSubject(v); setTopic('') }} options={[['', 'All'], ...d.subjects.map(x => [x.id, x.code] as [string, string])]} />
      <Pick label="Topic" value={topic} set={setTopic} options={[['', 'All'], ...d.topics.filter(t => !subject || t.subjectId === subject).map(t => [t.id, t.name] as [string, string])]} />
      <Pick label="How many questions" value={count} set={setCount} options={['5', '10', '20', '50'].map(v => [v, v])} />
      <p className="text-sm text-muted">{pool.length} missed or unanswered problems match. Mock exams do not change your review schedule.</p>
      <button className={btn + ' w-full'} disabled={!pool.length} onClick={() => update({ ids: shuffle(pool).slice(0, Number(count)).map(p => p.id), answers: {}, marks: {}, submitted: false })}>Start mock exam</button>
    </div>
    {exams.length > 0 && <Section title="History">{[...d.sessions].reverse().map((x, n) => {
      const i = d.sessions.length - 1 - n, change = i > 0 ? score(x.mock!) - score(exams[i - 1]) : undefined
      return <p key={x.id} className={card}>{new Date(x.createdAt).toLocaleDateString()}: {score(x.mock!)}% of {x.mock!.length}{change !== undefined && ` (${change > 0 ? '+' : ''}${change} from the one before)`}</p>
    })}</Section>}
    {repeated(exams).length > 0 && <Section title="Repeated mistakes">{repeated(exams).map(([id, times]) => { const p = d.problems.find(x => x.id === id); return p && <a key={id} className={card + ' block'} href={`#problem/${id}`}>{p.question.slice(0, 70)}<span className="block text-sm text-rose-500">Missed {times} times</span></a> })}</Section>}
  </div>
}

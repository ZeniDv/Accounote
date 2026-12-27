import { addDays } from './dates'
import { db } from './db'
import { Problems, Section } from './ui'
import { useLive } from './useLive'

function Bar({ label, value, max, text }: { label: string; value: number; max: number; text: string }) {
  return <div><div className="flex justify-between gap-2 text-sm"><span>{label}</span><span className="text-muted">{text}</span></div>
    <div className="h-2 rounded bg-line"><div className="h-2 rounded bg-indigo-500" style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div></div>
}
export function Progress({ today }: { today: string }) {
  const d = useLive(async () => ({ problems: await db.problems.toArray(), subjects: await db.subjects.orderBy('order').toArray(), topics: await db.topics.toArray(),
    errors: await db.errorCategories.toArray(), reviews: await db.reviewRecords.toArray(), points: await db.conceptCheckpoints.toArray(), notes: await db.conceptNotes.count() })).data
  if (!d) return null
  const ps = d.problems
  const sum = (list: typeof ps, k: 'totalAttempts' | 'independentSuccesses' | 'assistedSuccesses' | 'incorrectAttempts') => list.reduce((n, p) => n + p[k], 0)
  const rate = (list: typeof ps) => { const t = sum(list, 'totalAttempts'); return t ? Math.round((1 - sum(list, 'incorrectAttempts') / t) * 100) : null }
  const count = (f: (p: (typeof ps)[number]) => boolean) => ps.filter(f).length
  const groups = (items: { id: string; name: string }[], key: 'subjectId' | 'topicId') => items.map(x => ({ x, r: rate(ps.filter(p => p[key] === x.id)) })).filter(g => g.r !== null)
  const period = (days: number, step: number) => Array.from({ length: days / step }, (_, i) => {
    const end = addDays(today, -i * step), start = addDays(end, 1 - step)
    return { label: step === 1 ? end : `${start} to ${end}`, n: d.reviews.filter(r => r.localDate >= start && r.localDate <= end).length }
  }).reverse()
  const chart = (items: { label: string; n: number }[]) => items.map(i => <Bar key={i.label} label={i.label} value={i.n} max={Math.max(1, ...items.map(x => x.n))} text={String(i.n)} />)
  const accuracy = rate(ps)
  return <div className="space-y-4">
    <Section title="Problem solving">
      <p>Saved {ps.length}, attempted {count(p => p.totalAttempts > 0)}</p>
      <p>Accuracy: {accuracy === null ? 'no attempts yet' : `${accuracy}% of ${sum(ps, 'totalAttempts')} attempts`}</p>
      <p>Independent successes {sum(ps, 'independentSuccesses')}, assisted {sum(ps, 'assistedSuccesses')}, incorrect {sum(ps, 'incorrectAttempts')}</p>
      <p>Mastered {count(p => p.masteryStatus === 'Mastered')}, learning {count(p => p.masteryStatus === 'Learning')}, needs review {count(p => p.masteryStatus === 'Needs Review')}</p>
      <p>Due today {count(p => p.nextReviewDate === today)}, overdue {count(p => p.nextReviewDate < today)}</p>
    </Section>
    <Section title="Concept understanding"><p>{d.points.filter(p => p.status === 'Understood').length} of {d.notes * 10} checkpoints understood</p></Section>
    <Section title="Subjects (accuracy)">{groups(d.subjects.map(s => ({ id: s.id, name: s.code })), 'subjectId').map(g => <Bar key={g.x.id} label={g.x.name} value={g.r!} max={100} text={`${g.r}%`} />)}</Section>
    <Section title="Topics (accuracy)">{groups(d.topics, 'topicId').map(g => <Bar key={g.x.id} label={g.x.name} value={g.r!} max={100} text={`${g.r}%`} />)}</Section>
    <Section title="Error types (problems)">{chart(d.errors.map(e => ({ label: e.name, n: count(p => p.errorCategoryId === e.id) })).sort((a, b) => b.n - a.n))}</Section>
    <Section title="Reviews, last 7 days">{chart(period(7, 1))}</Section>
    <Section title="Reviews, last 4 weeks">{chart(period(28, 7))}</Section>
    <Section title="Recurring mistakes (missed twice or more)"><Problems items={ps.filter(p => p.incorrectAttempts > 1)} empty="None so far." /></Section>
  </div>
}

import { addDays } from './dates'
import { db } from './db'
import { Bar, card, Problems, Section, Stat } from './ui'
import { useLive } from './useLive'

export function Progress({ today }: { today: string }) {
  const d = useLive(async () => ({ problems: await db.problems.toArray(), subjects: await db.subjects.orderBy('order').toArray(), topics: await db.topics.toArray(),
    errors: await db.errorCategories.toArray(), reviews: await db.reviewRecords.toArray(), points: await db.conceptCheckpoints.toArray(), notes: await db.conceptNotes.count() })).data
  if (!d) return null
  const ps = d.problems
  const sum = (list: typeof ps, k: 'totalAttempts' | 'independentSuccesses' | 'assistedSuccesses' | 'incorrectAttempts') => list.reduce((n, p) => n + p[k], 0)
  const rate = (list: typeof ps) => { const t = sum(list, 'totalAttempts'); return t ? Math.round((1 - sum(list, 'incorrectAttempts') / t) * 100) : null }
  const count = (f: (p: (typeof ps)[number]) => boolean) => ps.filter(f).length
  const mastered = count(p => p.masteryStatus === 'Mastered'), learning = count(p => p.masteryStatus === 'Learning'), needs = count(p => p.masteryStatus === 'Needs Review')
  const accuracy = rate(ps), understood = d.points.filter(p => p.status === 'Understood').length
  const groups = (items: { id: string; name: string }[], key: 'subjectId' | 'topicId') => items.map(x => ({ x, r: rate(ps.filter(p => p[key] === x.id)) })).filter(g => g.r !== null)
  const period = (days: number, step: number) => Array.from({ length: days / step }, (_, i) => {
    const end = addDays(today, -i * step), start = addDays(end, 1 - step)
    return { label: step === 1 ? end : `${start} to ${end}`, n: d.reviews.filter(r => r.localDate >= start && r.localDate <= end).length }
  }).reverse()
  const chart = (title: string, items: { label: string; n: number }[]) => <Section title={title}><div className={card + ' space-y-3'}>
    {items.map(i => <Bar key={i.label} label={i.label} value={i.n} max={Math.max(1, ...items.map(x => x.n))} text={String(i.n)} />)}</div></Section>
  return <div className="space-y-4">
    {!ps.length && <p className="text-muted">Nothing to measure yet. <a className="text-indigo-400" href="#log">Log your first problem.</a></p>}
    <div className="grid grid-cols-2 gap-3">
      <Stat label="Saved" value={ps.length} note={`${count(p => p.totalAttempts > 0)} attempted`} />
      <Stat label="Mastered" value={mastered} tone="text-emerald-500" />
      <Stat label="Learning" value={learning} tone="text-amber-500" />
      <Stat label="Needs Review" value={needs} tone="text-rose-500" />
    </div>
    <div className={card + ' space-y-3'}>
      <p><span className="text-3xl font-bold">{accuracy === null ? '—' : `${accuracy}%`}</span> practice accuracy</p>
      <div className="flex h-3 overflow-hidden rounded-full bg-line" role="img" aria-label={`${mastered} mastered, ${learning} learning, ${needs} need review`}>
        {([[mastered, 'bg-emerald-500'], [learning, 'bg-amber-500'], [needs, 'bg-rose-500']] as const).map(([n, c]) => <div key={c} className={c} style={{ width: `${(n / Math.max(1, mastered + learning + needs)) * 100}%` }} />)}
      </div>
      <p className="text-sm text-muted">Independent {sum(ps, 'independentSuccesses')}, assisted {sum(ps, 'assistedSuccesses')}, incorrect {sum(ps, 'incorrectAttempts')}. Due today {count(p => p.nextReviewDate === today)}, overdue {count(p => p.nextReviewDate < today)}.</p>
    </div>
    <div className={card}><Bar label="Concept understanding" value={understood} max={d.notes * 10} text={`${understood} of ${d.notes * 10} checkpoints understood`} /></div>
    {chart('Error breakdown', d.errors.map(e => ({ label: e.name, n: count(p => p.errorCategoryId === e.id) })).sort((a, b) => b.n - a.n))}
    {chart('Reviews, last 7 days', period(7, 1))}
    {chart('Reviews, last 4 weeks', period(28, 7))}
    {[['Subjects (accuracy)', groups(d.subjects.map(s => ({ id: s.id, name: s.code })), 'subjectId')] as const, ['Topics (accuracy)', groups(d.topics, 'topicId')] as const].map(([title, items]) =>
      <Section key={title} title={title}><div className={card + ' space-y-3'}>{items.length ? items.map(g => <Bar key={g.x.id} label={g.x.name} value={g.r!} max={100} text={`${g.r}%`} />) : <p className="text-muted">No attempts yet.</p>}</div></Section>)}
    <Section title="Recurring mistakes (missed twice or more)"><Problems items={ps.filter(p => p.incorrectAttempts > 1)} empty="None so far." /></Section>
  </div>
}

import { addDays } from './dates'
import { db } from './db'
import { list, Problems, Section } from './ui'
import { useLive } from './useLive'

export function Dashboard({ today }: { today: string }) {
  const d = useLive(async () => ({ problems: await db.problems.toArray(), subjects: await db.subjects.orderBy('order').toArray(), topics: await db.topics.toArray(),
    errors: await db.errorCategories.toArray(), exam: (await db.settings.get('examDate'))?.value, last: (await db.settings.get('lastBackup'))?.value,
    reviews: await db.reviewRecords.where('localDate').aboveOrEqual(addDays(today, -6)).count() }), [today]).data
  if (!d) return null
  const ps = d.problems
  const count = (f: (p: (typeof ps)[number]) => boolean) => ps.filter(f).length
  const sum = (k: 'independentSuccesses' | 'assistedSuccesses' | 'incorrectAttempts') => ps.reduce((n, p) => n + p[k], 0)
  const stats: [string, number][] = [['Problems', ps.length], ['Attempted', count(p => p.totalAttempts > 0)], ['Correct attempts', sum('independentSuccesses') + sum('assistedSuccesses')],
    ['Incorrect attempts', sum('incorrectAttempts')], ['Unattempted', count(p => p.totalAttempts === 0)], ['Mastered', count(p => p.masteryStatus === 'Mastered')],
    ['Still learning', count(p => p.masteryStatus === 'Learning' || p.masteryStatus === 'Needs Review')], ['Due today', count(p => p.nextReviewDate === today)],
    ['Overdue', count(p => p.nextReviewDate < today)], ['Reviews, 7 days', d.reviews]]
  const weak = d.subjects.map(s => {
    const mine = ps.filter(p => p.subjectId === s.id)
    const tries = mine.reduce((n, p) => n + p.totalAttempts, 0)
    return { s, tries, rate: tries ? 1 - mine.reduce((n, p) => n + p.incorrectAttempts, 0) / tries : 1 }
  }).filter(x => x.tries && x.rate < 1).sort((a, b) => a.rate - b.rate).slice(0, 3)
  const attention = d.topics.map(t => ({ t, n: count(p => p.topicId === t.id && p.masteryStatus === 'Needs Review') })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 3)
  const common = d.errors.map(e => ({ e, n: count(p => p.errorCategoryId === e.id) })).sort((a, b) => b.n - a.n)[0]
  return <div className="space-y-4">
    {d.exam && d.exam >= today && <p className="font-bold">{Math.round((Date.parse(d.exam) - Date.parse(today)) / 86400000)} days to your CPALE target date</p>}
    {ps.length > 0 && (!d.last || d.last <= addDays(today, -7)) && <a className="block rounded-lg border border-amber-500 p-3" href="#settings">{d.last ? `Last backup was ${d.last}.` : 'You have no backup yet.'} Tap to back up.</a>}
    <a className="block rounded-lg border border-line bg-card p-3 text-muted" href="#library">Search all problems</a>
    <dl className="grid grid-cols-2 gap-2">{stats.map(([k, v]) => <div key={k} className="rounded-lg bg-card p-3"><dt className="text-sm text-muted">{k}</dt><dd className="text-xl font-bold">{v}</dd></div>)}</dl>
    {weak.length > 0 && <Section title="Weakest subjects">{weak.map(w => <p key={w.s.id}>{w.s.code}: {Math.round(w.rate * 100)}% correct</p>)}</Section>}
    {attention.length > 0 && <Section title="Topics needing attention">{attention.map(a => <a className="block" key={a.t.id} href={`#topic/${a.t.id}`}>{a.t.name}: {a.n}</a>)}</Section>}
    {common?.n > 0 && <Section title="Most frequent error"><p>{common.e.name} ({common.n})</p></Section>}
    <Section title="Upcoming reviews"><Problems items={ps.filter(p => p.nextReviewDate > today).sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate)).slice(0, 3)} empty="Nothing scheduled ahead." /></Section>
    <Section title="Recent activity"><Problems items={[...ps].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3)} /></Section>
    <Section title="Subjects"><ul className={list}>{d.subjects.map(s => <li key={s.id}><a className="flex justify-between p-3" href={`#subject/${s.id}`}><strong>{s.code}</strong><span className="text-muted">{count(p => p.subjectId === s.id)} problems</span></a></li>)}</ul></Section>
  </div>
}

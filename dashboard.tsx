import { addDays } from './dates'
import { rankTopics } from './insights'
import { db } from './db'
import { Bar, btn, card, Problems, Section, Stat } from './ui'
import { useLive } from './useLive'

export function Dashboard({ today }: { today: string }) {
  const d = useLive(async () => ({ problems: await db.problems.toArray(), subjects: await db.subjects.toArray(), topics: await db.topics.toArray(), errors: await db.errorCategories.toArray(),
    exam: (await db.settings.get('examDate'))?.value, label: (await db.settings.get('examLabel'))?.value, last: (await db.settings.get('lastBackup'))?.value,
    reviews: await db.reviewRecords.where('localDate').aboveOrEqual(addDays(today, -6)).count() }), [today]).data
  if (!d) return null
  const ps = d.problems
  const count = (f: (p: (typeof ps)[number]) => boolean) => ps.filter(f).length
  const due = count(p => p.nextReviewDate <= today)
  const attention = rankTopics(ps, today).slice(0, 3)
  const common = d.errors.map(e => ({ e, n: count(p => p.errorCategoryId === e.id) })).sort((a, b) => b.n - a.n)[0]
  return <div className="space-y-3">
    {d.exam && d.exam >= today && <div className={card}>{d.label && <p className="text-muted">{d.label}</p>}
      <p className="text-3xl font-bold">{Math.round((Date.parse(d.exam) - Date.parse(today)) / 86400000)} days left</p><p className="text-muted">Target date: {d.exam}</p></div>}
    <div className="rounded-xl border border-indigo-500 bg-card p-4 space-y-3">
      {due ? <><p><span className="text-3xl font-bold">{due}</span> due today or overdue</p><a className={btn + ' block text-center'} href="#review/start">Start Review Session →</a></>
        : <><p>Nothing is due. Log a new problem or practice old ones.</p><a className={btn + ' block text-center'} href={ps.length ? '#practice' : '#log'}>{ps.length ? 'Practice' : 'Log your first problem'}</a></>}
    </div>
    <a className={card + ' block'} href="#amortize"><strong className="block">Amortization Tool</strong><span className="text-sm text-muted">Loans, bonds and lease schedules</span></a>
    <div className="grid grid-cols-2 gap-3">
      <Stat label="Total problems" value={ps.length} note={`${count(p => p.totalAttempts > 0)} attempted`} />
      <Stat label="Mastered" value={count(p => p.masteryStatus === 'Mastered')} note="3 consecutive passes" tone="text-emerald-500" />
      <Stat label="Learning" value={count(p => p.masteryStatus === 'Learning')} note="active reviews" tone="text-amber-500" />
      <Stat label="Due today" value={count(p => p.nextReviewDate === today)} note={`${count(p => p.nextReviewDate < today)} overdue`} tone="text-rose-500" />
    </div>
    {ps.length > 0 && (!d.last || d.last.slice(0, 10) <= addDays(today, -7)) && <a className="block rounded-xl border border-amber-500 p-4" href="#settings">{d.last ? `Last backup was ${d.last}.` : 'You have no backup yet.'} Tap to back up.</a>}
    {attention.length > 0 && <Section title="Recommended: weak topics">{attention.map(a => {
      const t = d.topics.find(x => x.id === a.topicId)
      const due = ps.filter(p => p.topicId === a.topicId && p.nextReviewDate <= today).length
      return <a key={a.topicId} className={card + ' block space-y-2'} href={due ? `#review/${a.topicId}` : `#topic/${a.topicId}`}>
        <Bar label={`${d.subjects.find(s => s.id === t?.subjectId)?.code}: ${t?.name}`} value={a.errors} max={a.attempts} text={`${Math.round(a.rate * 100)}% errors, ${a.overdue} overdue`} color="bg-rose-500" />
        <span className="text-sm text-indigo-400">{due ? `Review ${due} due` : 'Open topic'}</span></a> })}</Section>}
    <details className={card}><summary>More activity</summary><div className="space-y-3 pt-3">
      <p>Correct attempts {ps.reduce((n, p) => n + p.independentSuccesses + p.assistedSuccesses, 0)}, incorrect {ps.reduce((n, p) => n + p.incorrectAttempts, 0)}, unattempted {count(p => p.totalAttempts === 0)}</p>
      <p>Reviews in the last 7 days: {d.reviews}</p>
      {common?.n > 0 && <p>Most frequent error: {common.e.name} ({common.n})</p>}
      <Section title="Upcoming reviews"><Problems items={ps.filter(p => p.nextReviewDate > today).sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate)).slice(0, 3)} empty="Nothing scheduled ahead." /></Section>
      <Section title="Recent activity"><Problems items={[...ps].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3)} /></Section>
    </div></details>
  </div>
}

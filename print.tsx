import { useState } from 'react'
import { cells, headers, money, type Kind } from './amortization'
import { db } from './db'
import type { Problem, SavedSchedule } from './types'
import { AttachmentImage, btn, card } from './ui'
import { useLive } from './useLive'

const Block = ({ title, text }: { title: string; text?: string }) => text ? <div><h4 className="font-bold">{title}</h4><p className="whitespace-pre-wrap break-words font-mono text-sm">{text}</p></div> : null

function Schedule({ s }: { s: SavedSchedule }) {
  const head = headers(s.inputs.kind as Kind)
  return <div><h4 className="font-bold">{s.name}</h4><div className="overflow-x-auto"><table className="w-full text-right font-mono text-xs">
    <thead><tr>{head.map(h => <th key={h} className="border border-line p-1">{h}</th>)}</tr></thead>
    <tbody>{s.rows.map(r => <tr key={String(r.Period)}>{head.map((h, i) => { const v = r[h]; return <td key={h} className="border border-line p-1">{i > 1 && typeof v === 'number' ? money(v) : v}</td> })}</tr>)}</tbody></table></div></div>
}

/** scope: p-<problem id>, t-<topic id>, s-<subject id> or select */
export function PrintPage({ scope }: { scope: string }) {
  const type = scope.slice(0, 1), id = scope.slice(2)
  const d = useLive(async () => ({ problems: await db.problems.toArray(), topics: await db.topics.toArray(), subjects: await db.subjects.toArray(),
    images: await db.attachments.toArray(), schedules: await db.schedules.toArray() }), []).data
  const [picked, setPicked] = useState<string[]>([])
  if (!d) return null
  const chosen: Problem[] = scope === 'select' ? d.problems.filter(p => picked.includes(p.id)) : type === 'p' ? d.problems.filter(p => p.id === id) : type === 't' ? d.problems.filter(p => p.topicId === id) : []
  const topicName = (t: string) => d.topics.find(x => x.id === t)?.name ?? ''
  const subject = d.subjects.find(s => s.id === id)
  const toggle = (p: string) => setPicked(picked.includes(p) ? picked.filter(x => x !== p) : [...picked, p])
  return <div className="space-y-4">
    <div className="no-print space-y-2"><button className={btn} onClick={() => window.print()}>Print or save as PDF</button>
      <p className="text-sm text-muted">If nothing happens in the installed app, open Accounote in Chrome and try again.</p></div>
    {scope === 'select' && <div className={card + ' no-print space-y-1'}>{d.problems.map(p => <label key={p.id} className="flex gap-2 py-1"><input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />{(p.title || p.question).slice(0, 60)}</label>)}</div>}
    {type === 's' && scope !== 'select' && subject && <article className="space-y-3"><h3 className="text-xl font-bold">{subject.code}: progress report</h3>
      <table className="w-full text-left text-sm"><thead><tr>{['Topic', 'Problems', 'Attempts', 'Accuracy', 'Mastered'].map(h => <th key={h} className="border border-line p-1">{h}</th>)}</tr></thead>
        <tbody>{d.topics.filter(t => t.subjectId === id).map(t => {
          const mine = d.problems.filter(p => p.topicId === t.id)
          const tries = mine.reduce((n, p) => n + p.totalAttempts, 0), wrong = mine.reduce((n, p) => n + p.incorrectAttempts, 0)
          return <tr key={t.id}>{[t.name, mine.length, tries, tries ? `${Math.round((1 - wrong / tries) * 100)}%` : 'none yet', mine.filter(p => p.masteryStatus === 'Mastered').length].map((v, i) => <td key={i} className="border border-line p-1">{v}</td>)}</tr>
        })}</tbody></table></article>}
    {chosen.map(p => <article key={p.id} className="space-y-2 border-b border-line pb-4">
      <h3 className="font-bold">{p.title || topicName(p.topicId)}</h3>
      <Block title="Question" text={p.question} />
      {d.images.filter(a => a.problemId === p.id).map(a => <AttachmentImage key={a.id} blob={a.blob} />)}
      <Block title="My answer" text={p.myAnswer} /><Block title="Correct answer" text={p.correctAnswer} /><Block title="Solution and journal entries" text={p.correctExplanation} />
      <Block title="Exam trap" text={p.examTrap} /><Block title="Takeaway" text={p.takeaway} />
      {d.schedules.filter(s => s.problemId === p.id).map(s => <Schedule key={s.id} s={s} />)}
    </article>)}
  </div>
}

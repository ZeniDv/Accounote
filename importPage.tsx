import { useState } from 'react'
import { db } from './db'
import { localDate } from './dates'
import { newId } from './id'
import { duplicates, fullQuestion, itemErrors, parseImport, type Item } from './importer'
import { prompts } from './prompts'
import { initialSchedule } from './scheduler'
import { toast } from './toast'
import { alt, box, btn, card, Pick, run, Section } from './ui'
import { useLive } from './useLive'

type Entry = Item & { key: string; include: boolean }
const KEY = 'accounote-import'
const read = (): { text: string; items: Entry[] } => { try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (d && Array.isArray(d.items)) return d } catch { /* start fresh */ } return { text: '', items: [] } }

export function ImportPage() {
  const [d, setD] = useState(read)
  const [busy, setBusy] = useState(false)
  const data = useLive(async () => ({ subjects: await db.subjects.orderBy('order').toArray(), problems: await db.problems.toArray(), topics: await db.topics.toArray(), errors: await db.errorCategories.toArray() })).data
  if (!data) return null
  const update = (next: typeof d) => { setD(next); try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* preview still works */ } }
  const dups = duplicates(d.items, data.problems.map(p => p.question))
  const codes = data.subjects.map(s => s.code.toUpperCase())
  const errorsOf = (i: Entry) => [...itemErrors(i), ...(i.subject && !codes.includes(i.subject.toUpperCase()) ? [`Unknown subject “${i.subject}”.`] : [])]
  const chosen = d.items.filter(i => i.include)
  const blocked = chosen.filter(i => errorsOf(i).length).length
  const preview = () => run((async () => {
    const items = parseImport(d.text), dup = duplicates(items, data.problems.map(p => p.question))
    update({ text: d.text, items: items.map((x, n) => ({ ...x, key: newId(), include: !dup[n] })) })
  })())
  const change = (key: string, patch: Partial<Entry>) => update({ ...d, items: d.items.map(i => i.key === key ? { ...i, ...patch } : i) })
  const save = () => {
    setBusy(true)
    run(db.transaction('rw', db.subjects, db.topics, db.problems, async () => {
      const topics = await db.topics.toArray(), at = new Date().toISOString()
      for (const i of chosen) {
        const subject = data.subjects.find(s => s.code.toUpperCase() === i.subject.toUpperCase())!
        let topic = topics.find(t => t.subjectId === subject.id && t.name.trim().toLowerCase() === i.topic.trim().toLowerCase())
        if (!topic) { topic = { id: newId(), subjectId: subject.id, name: i.topic.trim(), description: '', createdAt: at, updatedAt: at }; await db.topics.add(topic); topics.push(topic) }
        await db.problems.add({ id: newId(), subjectId: subject.id, topicId: topic.id, title: '', question: fullQuestion(i), myAnswer: i.studentAnswer, myExplanation: i.mistakeReason,
          correctAnswer: i.correctAnswer, correctExplanation: i.explanation, errorCategoryId: data.errors.find(e => e.name.toLowerCase() === i.errorType.trim().toLowerCase())?.id,
          source: 'AI import', takeaway: '', tagIds: [], conceptIds: [], favorite: false, choices: i.choices, unanswered: i.status === 'unanswered',
          ...initialSchedule(i.status === 'incorrect' ? 'incorrect' : 'unattempted', localDate()), createdAt: at, updatedAt: at })
      }
    }).then(() => {
      const left = d.items.filter(i => !i.include)
      toast(`${chosen.length} imported.`); update({ text: left.length ? d.text : '', items: left })
    }).finally(() => setBusy(false)))
  }
  const field = (i: Entry, label: string, k: 'topic' | 'question' | 'studentAnswer' | 'correctAnswer' | 'explanation' | 'mistakeReason', rows = 1) => <label className="block text-xs text-muted">{label}
    <textarea rows={rows} className={box + ' text-sm text-ink'} value={i[k]} onChange={e => change(i.key, { [k]: e.target.value } as Partial<Entry>)} /></label>
  return <div className="space-y-4">
    <Section title="1. Copy a prompt into your AI app">{prompts.map(p => <div key={p.name} className={card + ' space-y-2'}><p className="font-bold">{p.name}</p><p className="text-sm text-muted">{p.use}</p>
      <button className={alt} onClick={() => run(navigator.clipboard.writeText(p.text).then(() => toast('Prompt copied.')))}>Copy prompt</button>
      <details><summary className="text-sm text-muted">View prompt</summary><p className="whitespace-pre-wrap break-words text-xs">{p.text}</p></details></div>)}</Section>
    <Section title="2. Paste the AI’s reply"><textarea aria-label="AI reply" rows={6} className={box + ' font-mono text-xs'} value={d.text} onChange={e => update({ ...d, text: e.target.value })} />
      <button className={btn + ' w-full'} disabled={!d.text.trim()} onClick={preview}>Preview</button></Section>
    {d.items.length > 0 && <Section title={`3. Check ${d.items.length} entries, then import`}>
      <p className="text-sm text-muted">AI answers can be wrong. Check figures and answers against your source.</p>
      {d.items.map((i, n) => <div key={i.key} className={card + ' space-y-2' + (i.include && errorsOf(i).length ? ' border-rose-500' : '')}>
        <label className="flex gap-2 font-bold"><input type="checkbox" checked={i.include} onChange={e => change(i.key, { include: e.target.checked })} />Import entry {n + 1}</label>
        {dups[n] && <p className="text-sm text-amber-500">Possible duplicate. Tick to import it anyway.</p>}
        {errorsOf(i).map(x => <p key={x} className="text-sm text-rose-500">{x}</p>)}
        <Pick label="Subject" value={codes.includes(i.subject.toUpperCase()) ? i.subject.toUpperCase() : ''} set={v => change(i.key, { subject: v })} options={[['', 'Choose'], ...data.subjects.map(s => [s.code.toUpperCase(), s.code] as [string, string])]} />
        {field(i, 'Topic', 'topic')}{field(i, 'Question', 'question', 4)}
        {i.choices.map((c, k) => <input key={k} aria-label={`Choice ${k + 1}`} className={box + ' text-sm'} value={c} onChange={e => change(i.key, { choices: i.choices.map((x, m) => m === k ? e.target.value : x) })} />)}
        {field(i, 'My answer', 'studentAnswer')}{field(i, 'Correct answer', 'correctAnswer')}{field(i, 'Explanation', 'explanation', 3)}{field(i, 'Why I missed it', 'mistakeReason', 2)}
        <Pick label="Status" value={i.status} set={v => change(i.key, { status: v as Item['status'] })} options={[['', 'Choose'], ['incorrect', 'Incorrect'], ['unanswered', 'Unanswered']]} />
        <button className={alt + ' text-rose-500'} onClick={() => update({ ...d, items: d.items.filter(x => x.key !== i.key) })}>Remove</button></div>)}
      {blocked > 0 && <p role="alert" className="text-rose-500">Fix or untick {blocked} entries with errors first.</p>}
      <button className={btn + ' w-full'} disabled={busy || !chosen.length || blocked > 0} onClick={save}>Import {chosen.length} entries</button></Section>}
  </div>
}

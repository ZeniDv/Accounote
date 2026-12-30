import { useState } from 'react'
import { money } from './amortization'
import { localDate } from './dates'
import { db } from './db'
import { openSaved, readJournal, writeJournal, type JournalDraft } from './drafts'
import { newId } from './id'
import { chart, check, classes, compare, describe, exercises, generate, templates, type Class, type Line } from './journal'
import { createProblem } from './problems'
import { SavedList } from './saved'
import { toast } from './toast'
import { alt, box, btn, card, Pick, run, Section } from './ui'
import { useLive } from './useLive'

const blankLine = (side: 'Dr' | 'Cr'): Line => ({ account: '', cls: '', side, amount: '' })
const asText = (lines: Line[]) => [...lines].sort((a, b) => b.side.localeCompare(a.side)).map(l => `${l.side === 'Cr' ? '    ' : ''}${l.side}. ${l.account}  ₱${l.amount}`).join('\n')

function Editor({ lines, set }: { lines: Line[]; set: (l: Line[]) => void }) {
  const change = (i: number, patch: Partial<Line>) => set(lines.map((l, n) => n === i ? { ...l, ...patch } : l))
  const totals = check(lines)
  return <div className="space-y-2">
    <datalist id="accounts">{Object.keys(chart).map(a => <option key={a} value={a} />)}</datalist>
    {lines.map((l, i) => <div key={i} className="space-y-2 rounded-lg border border-line p-2">
      <div className="flex gap-2"><input aria-label={`Account, line ${i + 1}`} list="accounts" placeholder="Account" className={box} value={l.account} onChange={e => change(i, { account: e.target.value, cls: chart[e.target.value] ?? l.cls })} />
        <button className={alt} aria-label={`Remove line ${i + 1}`} onClick={() => set(lines.filter((_, n) => n !== i))}>✕</button></div>
      <div className="flex gap-2"><button className={alt} aria-label="Switch debit or credit" onClick={() => change(i, { side: l.side === 'Dr' ? 'Cr' : 'Dr' })}>{l.side === 'Dr' ? 'Debit' : 'Credit'}</button>
        <input aria-label={`Amount, line ${i + 1}`} inputMode="decimal" placeholder="Amount" className={box} value={l.amount} onChange={e => change(i, { amount: e.target.value })} /></div>
      {l.account && !chart[l.account] && <select aria-label="Classification" className={box} value={l.cls} onChange={e => change(i, { cls: e.target.value as Class })}><option value="">Classify this account</option>{classes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}
    </div>)}
    <div className="flex gap-2"><button className={alt} onClick={() => set([...lines, blankLine('Dr')])}>+ Debit</button><button className={alt} onClick={() => set([...lines, blankLine('Cr')])}>+ Credit</button></div>
    <p className="text-sm">Debits ₱{money(totals.debit)} · Credits ₱{money(totals.credit)}</p>
  </div>
}

export function JournalPage() {
  const [d, setD] = useState<JournalDraft>(() => readJournal())
  const data = useLive(async () => ({ problems: await db.problems.toArray(), topics: await db.topics.toArray(), saved: await db.schedules.toArray() })).data
  const [problem, setProblem] = useState('')
  const [topic, setTopic] = useState('')
  const update = (patch: Partial<JournalDraft>) => { const next = { ...d, ...patch }; setD(next); writeJournal(next) }
  const template = templates.find(t => t.id === d.template) ?? templates[0]
  const exercise = exercises.find(e => e.id === d.exercise) ?? exercises[0]
  const expected = generate(exercise.template, exercise.answers)
  const result = d.revealed ? compare(d.practice, expected) : undefined
  const checked = check(d.lines)
  const exists = !!data?.saved.some(s => s.id === d.id)
  const save = (asNew: boolean) => run((async () => {
    if (checked.problems.length) throw new Error(checked.problems[0])
    const at = new Date().toISOString(), old = !asNew && d.id ? await db.schedules.get(d.id) : undefined, id = old?.id ?? newId()
    await db.schedules.put({ id, createdAt: old?.createdAt ?? at, updatedAt: at, tool: 'journal', name: d.name.trim() || `${d.kind} entry ${localDate()}`,
      problemId: problem && await db.problems.get(problem) ? problem : old?.problemId, inputs: { kind: d.kind, note: d.note, lines: JSON.stringify(d.lines) }, columns: ['Account', 'Debit', 'Credit'],
      results: [`${d.kind} entry. ${d.note}`.trim()], rows: [...d.lines].sort((a, b) => b.side.localeCompare(a.side)).map(l => ({ Account: l.account, Debit: l.side === 'Dr' ? l.amount : '', Credit: l.side === 'Cr' ? l.amount : '' })) })
    update({ id }); toast(old ? 'Entry updated.' : 'Entry saved.')
  })())
  const effects = (lines: Line[]) => <div className={card + ' space-y-2 text-sm'}>{lines.filter(l => l.account).map((l, i) => <p key={i}>{describe(l)}</p>)}</div>
  return <div className="space-y-4">
    <a className="text-indigo-400" href="#tools">← Accounting Tools</a>
    <div className="flex gap-2" role="tablist">{(['guided', 'builder', 'practice'] as const).map(m => <button key={m} role="tab" aria-selected={d.mode === m} className={(d.mode === m ? btn : alt) + ' flex-1'} onClick={() => update({ mode: m })}>{m === 'guided' ? 'Guided' : m === 'builder' ? 'Builder' : 'Practice'}</button>)}</div>

    {d.mode === 'guided' && <div className={card + ' space-y-3'}>
      <Pick label="What happened?" value={template.id} set={v => update({ template: v, answers: {} })} options={templates.map(t => [t.id, `${t.group}: ${t.name}`])} />
      {template.questions.map(q => q.options
        ? <Pick key={template.id + q.key} label={q.label} value={d.answers[q.key] ?? q.options[0]} set={v => update({ answers: { ...d.answers, [q.key]: v } })} options={q.options.map(o => [o, o])} />
        : <label key={template.id + q.key} className="block text-sm text-muted">{q.label}<input inputMode="decimal" className={box + ' text-ink'} value={d.answers[q.key] ?? ''} onChange={e => update({ answers: { ...d.answers, [q.key]: e.target.value } })} /></label>)}
      {template.assume && <p className="text-xs text-muted">Assumes: {template.assume}</p>}
      <button className={btn + ' w-full'} onClick={() => run((async () => {
        const lines = generate(template.id, d.answers)
        const kind = template.group === 'Adjusting' ? 'Adjusting' : template.id === 'reverse' ? 'Reversing' : template.id.startsWith('close') ? 'Closing' : 'Regular'
        update({ lines, kind, note: template.name, id: undefined, name: '', mode: 'builder' })
      })())}>Generate and review the entry</button>
      <p className="text-xs text-muted">If your transaction does not match a type exactly, use the Builder instead.</p>
    </div>}

    {d.mode === 'builder' && <>
      <div className={card + ' space-y-3'}>
        <Pick label="Entry type" value={d.kind} set={v => update({ kind: v })} options={['Regular', 'Adjusting', 'Closing', 'Reversing', 'Other'].map(k => [k, k])} />
        <label className="block text-sm text-muted">Description or explanation<input className={box + ' text-ink'} value={d.note} onChange={e => update({ note: e.target.value })} /></label>
        <Editor lines={d.lines} set={lines => update({ lines })} />
        {checked.problems.map(p => <p key={p} className="text-sm text-amber-500">{p}</p>)}
        {!checked.problems.length && <p className="text-emerald-500">The entry balances.</p>}
      </div>
      <Section title="Effect of each line">{effects(d.lines)}</Section>
      <div className={card + ' space-y-3'}>
        <label className="block text-sm text-muted">Name<input className={box + ' text-ink'} value={d.name} onChange={e => update({ name: e.target.value })} /></label>
        <Pick label="Attach to problem" value={problem} set={setProblem} options={[['', 'Not attached'], ...(data?.problems ?? []).map(p => [p.id, (p.title || p.question).slice(0, 60)] as [string, string])]} />
        <button className={btn + ' w-full'} disabled={checked.problems.length > 0} onClick={() => save(false)}>{exists ? 'Update saved entry' : 'Save entry'}</button>
        {exists && <button className={alt + ' w-full'} onClick={() => save(true)}>Save as New</button>}
        <button className={alt} onClick={() => update({ lines: [blankLine('Dr'), blankLine('Cr')], note: '', name: '', kind: 'Regular', id: undefined })}>New blank entry</button>
      </div></>}

    {d.mode === 'practice' && <div className="space-y-3">
      <div className={card + ' space-y-3'}>
        <Pick label="Exercise" value={exercise.id} set={v => update({ exercise: v, practice: [blankLine('Dr'), blankLine('Cr')], revealed: false })} options={exercises.map((e, i) => [e.id, `Exercise ${i + 1}`])} />
        <p className="font-semibold">{exercise.text}</p>
        <Editor lines={d.practice} set={practice => update({ practice, revealed: false })} />
        {!d.revealed && <button className={btn + ' w-full'} onClick={() => update({ revealed: true })}>Check and reveal solution</button>}
      </div>
      {result && <>
        <p className={result.correct ? 'text-emerald-500' : 'text-rose-500'}>{result.correct ? 'Correct.' : 'Not quite yet.'}</p>
        {result.feedback.map(f => <p key={f} className="text-sm">{f}</p>)}
        <Section title="Expected entry"><p className={card + ' whitespace-pre-wrap font-mono text-sm'}>{asText(expected)}</p>{effects(expected)}</Section>
        <div className={card + ' space-y-2'}>
          <Pick label="Save to Library under" value={topic} set={setTopic} options={[['', 'Choose a topic'], ...(data?.topics ?? []).map(t => [t.id, t.name] as [string, string])]} />
          <button className={alt} disabled={!topic} onClick={() => run(createProblem({ topicId: topic, title: `Journal entry: ${exercise.text.slice(0, 40)}`, question: `Prepare the journal entry. ${exercise.text}`, myAnswer: asText(d.practice), correctAnswer: asText(expected), correctExplanation: expected.map(describe).join('\n') }, result.correct ? 'correct' : 'incorrect').then(() => toast('Saved to the Library.')))}>Save exercise and result</button>
          {!data?.topics.length && <p className="text-sm text-muted">Add a topic in the Library first.</p>}
        </div></>}
    </div>}
    <SavedList items={(data?.saved ?? []).filter(s => s.tool === 'journal')} open={s => { openSaved(s); setD(readJournal()) }} />
  </div>
}

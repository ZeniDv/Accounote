import { useState } from 'react'
import { db } from './db'
import { useGuard } from './guard'
import { newId } from './id'
import { composePrompt, mergeProfiles, type Request } from './promptProfiles'
import { toast } from './toast'
import { alt, box, btn, card, Pick, run, Section } from './ui'
import { useLive } from './useLive'

export function PromptStudio() {
  const saved = useLive(() => db.promptProfiles.toArray()).data
  const [chosen, setChosen] = useState('builtin-level1')
  const [edit, setEdit] = useState<{ id: string; text: string; name: string }>()
  const [r, setR] = useState<Request>({ subject: '', count: '25', coverage: '', start: '1' })
  const profiles = mergeProfiles(saved ?? [])
  const p = profiles.find(x => x.id === chosen) ?? profiles[0]
  const draft = edit?.id === p.id ? edit : undefined
  const text = draft?.text ?? p.text, name = draft?.name ?? p.name
  const dirty = !!draft && (draft.text !== p.text || draft.name !== p.name)
  useGuard(dirty ? 'Your prompt changes are not saved. Leave anyway?' : null)
  if (!saved) return null
  const change = (patch: { text?: string; name?: string }) => setEdit({ id: p.id, text, name, ...patch })
  const save = () => run((async () => {
    if (!text.trim() || !name.trim()) throw new Error('The name and the prompt cannot be empty.')
    const at = new Date().toISOString(), old = await db.promptProfiles.get(p.id)
    await db.promptProfiles.put({ id: p.id, name, text, createdAt: old?.createdAt ?? at, updatedAt: at }); setEdit(undefined); toast('Prompt saved.')
  })())
  const duplicate = () => run((async () => {
    const id = newId()
    const at = new Date().toISOString()
    await db.promptProfiles.add({ id, name: `${name} (copy)`, text, createdAt: at, updatedAt: at }); setEdit(undefined); setChosen(id); toast('Copy made.')
  })())
  const remove = (message: string, done: string) => { if (confirm(message)) run(db.promptProfiles.delete(p.id).then(() => { setEdit(undefined); toast(done) })) }
  const field = (label: string, k: keyof Request, numeric?: boolean) => <label className="block text-sm text-muted">{label}<input inputMode={numeric ? 'numeric' : undefined} className={box + ' text-ink'} value={r[k]} onChange={e => setR({ ...r, [k]: e.target.value })} /></label>
  return <div className="space-y-4">
    <a className="text-indigo-400" href="#testbank">← Test Bank Maker</a>
    <Pick label="Profile" value={p.id} set={id => { if (!dirty || confirm('Discard your unsaved changes?')) { setEdit(undefined); setChosen(id) } }} options={profiles.map(x => [x.id, x.name + (x.edited ? ' (edited)' : '')])} />
    <Section title="This request">
      <div className={card + ' space-y-2'}>{field('Subject', 'subject')}{field('Number of questions', 'count', true)}{field('Start numbering at', 'start', true)}{field('Coverage or topics', 'coverage')}
        <p className="text-xs text-muted">AI replies often get cut off when long. Ask for 25 or fewer at a time.</p></div>
      <button className={btn + ' w-full'} onClick={() => run(navigator.clipboard.writeText(composePrompt(text, r)).then(() => toast('Prompt copied. Paste it into your AI app with your sources.')))}>Copy prompt</button>
      <details className={card}><summary>View exactly what will be copied</summary><p className="whitespace-pre-wrap break-words pt-2 font-mono text-xs">{composePrompt(text, r)}</p></details>
    </Section>
    <Section title="Edit the profile">
      {!p.builtIn && <label className="block text-sm text-muted">Name<input className={box + ' text-ink'} value={name} onChange={e => change({ name: e.target.value })} /></label>}
      <textarea aria-label="Prompt text" rows={14} className={box + ' text-sm'} value={text} onChange={e => change({ text: e.target.value })} />
      <p className="text-xs text-muted">The Accounote JSON rules are added automatically when you copy.</p>
      <div className="flex flex-wrap gap-2"><button className={btn} disabled={!dirty} onClick={save}>Save</button>
        {dirty && <button className={alt} onClick={() => setEdit(undefined)}>Cancel changes</button>}
        <button className={alt} onClick={duplicate}>Duplicate</button>
        {p.builtIn ? <button className={alt} disabled={!p.edited && !dirty} onClick={() => remove('Replace your edits with the original prompt?', 'Original restored.')}>Restore original</button>
          : <button className={alt + ' text-rose-500'} onClick={() => remove(`Delete “${p.name}”?`, 'Prompt deleted.')}>Delete</button>}</div>
    </Section>
  </div>
}

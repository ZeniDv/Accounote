import { useCallback, useState } from 'react'
import { saveFile } from './backupDb'
import { db } from './db'
import { readJson, sample, type BankData } from './testbank'
import { Editor } from './testBankEditor'
import { deleteBank, duplicateBank, originalText, saveImportedBank, updateBank } from './testbankStore'
import { toast } from './toast'
import { alt, box, btn, card, Pick, run, Section } from './ui'
import { useLive } from './useLive'

const PASTE = 'accounote-testbank-import', WORK = 'accounote-testbank-draft'
interface Draft { data: BankData; original: string; bankId?: string; changed: boolean }
const read = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
const readDraft = (): Draft | undefined => { try { const d = JSON.parse(read(WORK) ?? 'null'); return d?.data ? d : undefined } catch { return undefined } }
const download = (name: string, text: string) => saveFile(new TextEncoder().encode(text), `${name.replace(/[^a-z0-9]+/gi, '-').slice(0, 40) || 'test-bank'}.json`)

export function TestBankPage() {
  const [draft, setDraft] = useState<Draft | undefined>(readDraft)
  const [text, setText] = useState(() => read(PASTE) ?? '')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState('')
  const [kept, setKept] = useState(true)
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState('')
  const banks = useLive(() => db.testBanks.orderBy('updatedAt').reverse().toArray()).data

  const keep = (next?: Draft) => { try { next ? localStorage.setItem(WORK, JSON.stringify(next)) : localStorage.removeItem(WORK); setKept(true) } catch { setKept(false) } }
  const store = (next?: Draft) => { setDraft(next); keep(next) }
  const change = useCallback((next: BankData | ((d: BankData) => BankData)) => setDraft(d => {
    if (!d) return d
    const updated = { ...d, data: typeof next === 'function' ? next(d.data) : next, changed: true }
    keep(updated)
    return updated
  }), [])
  const editText = (v: string) => { setText(v); setProblem(''); try { localStorage.setItem(PASTE, v) } catch { /* the box still works */ } }
  const replaceOk = () => !draft?.changed || confirm('You have unsaved changes in another test bank. Discard them?')
  const preview = () => {
    if (!replaceOk()) return
    setBusy('Reading questions…'); setProblem('')
    setTimeout(() => {
      try {
        const data = readJson(text) as BankData
        if (!Array.isArray(data.questions)) throw new Error('No "questions" list was found.')
        store({ data, original: text, changed: false }); scrollTo(0, 0)
      } catch (e) { setProblem((e as Error).message) }
      setBusy('')
    }, 30)
  }
  const save = () => {
    const d = draft!
    setBusy('Saving…')
    run((d.bankId ? updateBank(d.bankId, d.data) : saveImportedBank(d.original, d.data)).then(() => {
      store(undefined); if (!d.bankId) editText(''); toast('Test bank saved.')
    }).finally(() => setBusy('')))
  }

  if (draft) return <div className="space-y-4">
    <button className="text-indigo-400" onClick={() => { if (!draft.changed && draft.bankId) store(undefined); else if (confirm(draft.bankId ? 'Discard your unsaved changes?' : 'Discard this import? The pasted text is kept.')) store(undefined) }}>← My Test Banks</button>
    <p className="text-sm text-muted">{draft.bankId ? 'Editing a saved test bank.' : 'Import preview. Nothing is saved until you tap Save.'} Check every answer; AI can be wrong.</p>
    <p role="status" className={'text-sm ' + (kept ? 'text-muted' : 'text-rose-500')}>{!kept ? 'Phone storage is full: this draft is not being kept. Save now.' : draft.changed ? 'Draft kept on this phone. Not saved to your test banks yet.' : 'No changes.'}</p>
    <Editor data={draft.data} change={change} />
    <button className={btn + ' w-full'} disabled={!!busy || (!!draft.bankId && !draft.changed)} onClick={save}>{busy || (draft.bankId ? 'Save changes' : 'Approve and save test bank')}</button>
    <div className="flex flex-wrap gap-2">
      <button className={alt} onClick={() => download(`${draft.data.title}-original`, draft.original)}>Download original JSON</button>
      <button className={alt} onClick={() => { if (confirm('Replace your edits with the original import?')) run(Promise.resolve().then(() => change(readJson(draft.original) as BankData))) }}>Restore original</button>
    </div>
  </div>

  const subjects = [...new Set((banks ?? []).map(b => b.subject))]
  const found = (banks ?? []).filter(b => (!subject || b.subject === subject) && `${b.title} ${b.subject}`.toLowerCase().includes(q.toLowerCase()))
  const open = (id: string, data: BankData) => run(originalText(id).then(original => { store({ data, original: original ?? JSON.stringify(data, null, 2), bankId: id, changed: false }); scrollTo(0, 0) }))
  return <div className="space-y-4">
    <a className="text-indigo-400" href="#tools">← Accounting Tools</a>
    <a className={card + ' block'} href="#prompts"><strong className="block">AI Prompt Studio</strong><span className="text-sm text-muted">Copy a Level 1, 2 or 3 prompt for your AI app.</span></a>
    <Section title="Import questions">
      <input aria-label="JSON file" type="file" accept=".json,.txt,application/json" className="block w-full" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(f.text().then(editText)) }} />
      <textarea aria-label="Test bank JSON" rows={6} placeholder="Paste the JSON here" className={box + ' font-mono text-xs'} value={text} onChange={e => editText(e.target.value)} />
      {problem && <p role="alert" className="text-rose-500">{problem}</p>}
      <button className={btn + ' w-full'} disabled={!text.trim() || !!busy} onClick={preview}>{busy || 'Preview import'}</button>
      <button className={alt} onClick={() => { if (!text.trim() || confirm('Replace the text with the sample?')) editText(sample) }}>Load a sample</button>
    </Section>
    <Section title="My Test Banks">
      {!!banks?.length && <><input aria-label="Search test banks" placeholder="Search" className={box} value={q} onChange={e => setQ(e.target.value)} />
        <Pick label="Subject" value={subject} set={setSubject} options={[['', 'All'], ...subjects.map(x => [x, x] as [string, string])]} /></>}
      {!banks?.length && <p className="text-muted">No saved test banks yet.</p>}
      {found.map(b => <div key={b.id} className={card + ' space-y-2'}>
        <p className="font-bold">{b.title}</p><p className="text-sm text-muted">{b.subject} · {b.data.questions.length} questions · {new Date(b.updatedAt).toLocaleDateString()}</p>
        <div className="flex flex-wrap gap-2"><button className={btn} onClick={() => { if (replaceOk()) open(b.id, b.data) }}>Open</button>
          <button className={alt} onClick={() => { const title = prompt('New name', b.title)?.trim(); if (title) run(updateBank(b.id, { ...b.data, title })) }}>Rename</button>
          <button className={alt} onClick={() => run(duplicateBank(b.id).then(() => toast('Copy made.')))}>Duplicate</button>
          <button className={alt} onClick={() => download(b.title, JSON.stringify(b.data, null, 2))}>Download</button>
          <button className={alt + ' text-rose-500'} onClick={() => { if (confirm(`Delete “${b.title}” and its original import? This cannot be undone.`)) run(deleteBank(b.id)) }}>Delete</button></div></div>)}
    </Section>
  </div>
}

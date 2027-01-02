import { useState } from 'react'
import { readJson, sample, summarize, validate, type Issue } from './testbank'
import { toast } from './toast'
import { alt, box, btn, card, run, Section } from './ui'

const KEY = 'accounote-testbank-import'
const read = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }

export function TestBankPage() {
  const [text, setText] = useState(read)
  const [strict, setStrict] = useState(false)
  const [report, setReport] = useState<{ issues: Issue[]; info?: ReturnType<typeof summarize>; fatal?: string }>()
  const [shown, setShown] = useState(50)
  const edit = (v: string) => { setText(v); setReport(undefined); try { localStorage.setItem(KEY, v) } catch { toast('Too large to keep as a draft. Keep the file.', 'error') } }
  const check = () => {
    setShown(50)
    try { const data = readJson(text); setReport({ issues: validate(data, { requireExplanations: strict }), info: summarize(data) }) }
    catch (e) { setReport({ issues: [], fatal: (e as Error).message }) }
  }
  const errors = report?.issues.filter(i => i.level === 'error') ?? [], warnings = report?.issues.filter(i => i.level === 'warning') ?? []
  return <div className="space-y-4">
    <a className="text-indigo-400" href="#tools">← Accounting Tools</a>
    <p className="text-sm text-muted">This version checks a test bank file. It does not save test banks yet, so keep your original file.</p>
    <Section title="Paste JSON or choose a file">
      <input aria-label="JSON file" type="file" accept=".json,.txt,application/json" className="block w-full" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(f.text().then(edit)) }} />
      <textarea aria-label="Test bank JSON" rows={8} className={box + ' font-mono text-xs'} value={text} onChange={e => edit(e.target.value)} />
      <label className="flex gap-2"><input type="checkbox" checked={strict} onChange={e => { setStrict(e.target.checked); setReport(undefined) }} />Require an explanation for every question</label>
      <button className={btn + ' w-full'} disabled={!text.trim()} onClick={check}>Check the file</button>
      <button className={alt} onClick={() => { if (!text.trim() || confirm('Replace the text with the sample?')) edit(sample) }}>Load a sample</button>
    </Section>
    {report?.fatal && <p role="alert" className="text-rose-500">{report.fatal}</p>}
    {report?.info && <>
      <div className={card + ' space-y-1'}><p className="font-bold">{report.info.title}</p>
        <p>{report.info.total} questions, {report.info.cases} shared cases</p>
        <p className="text-sm text-muted">Types: {report.info.byType.map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}</p>
        <p className="text-sm text-muted">Difficulty: {report.info.byDifficulty.map(([k, n]) => `${k} ${n} (${Math.round(n / report.info!.total * 100)}%)`).join(', ') || 'none'}</p>
        <p className={errors.length ? 'text-rose-500' : 'text-emerald-500'}>{errors.length ? `${errors.length} errors to fix` : 'No errors'}, {warnings.length} warnings</p></div>
      {[...errors, ...warnings].slice(0, shown).map((i, n) => <p key={n} className={'rounded-lg border p-2 text-sm ' + (i.level === 'error' ? 'border-rose-500' : 'border-amber-500')}>
        <strong>{i.level === 'error' ? 'Error' : 'Warning'}, {i.where}:</strong> {i.message}</p>)}
      {report.issues.length > shown && <button className={alt} onClick={() => setShown(shown + 100)}>Show more ({report.issues.length - shown} left)</button>}
    </>}
  </div>
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { createAutosaver, type SaveState } from './autosave'
import { db } from './db'
import { newId } from './id'
import { addAttachment, createProblem, deleteProblem, removeAttachment, setRelated, storageNearlyFull, updateProblem } from './problems'
import type { AttemptStatus, Problem } from './types'
import { alt, Area, AttachmentImage, box, btn, Pick, run, Section } from './ui'
import { useLive } from './useLive'
import { ImagePicker } from './cropper'
import { setGuard, useGuard } from './guard'
import { toast } from './toast'
import { ProblemLinks } from './study'
import { AttachedSchedules } from './amortize'

const blank = { topicId: '', title: '', question: '', myAnswer: '', myExplanation: '', correctAnswer: '', correctExplanation: '',
  errorCategoryId: '', difficulty: '', confidence: '', source: '', takeaway: '', examTrap: '', tags: '', status: 'unattempted' }
type Form = typeof blank
const KEY = 'cpa-draft'
const readDraft = (): Partial<Form> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }

async function content(f: Form, withTags = true) {
  const { status, tags, ...rest } = f
  const tagIds: string[] = []
  for (const name of withTags ? [...new Set(tags.split(',').map(t => t.trim()).filter(Boolean))] : []) {
    let tag = await db.tags.where('name').equals(name).first()
    if (!tag) { tag = { id: newId(), name }; await db.tags.add(tag) }
    tagIds.push(tag.id)
  }
  return { ...rest, ...(withTags && { tagIds }), errorCategoryId: f.errorCategoryId || undefined,
    difficulty: (f.difficulty || undefined) as Problem['difficulty'], confidence: (f.confidence || undefined) as Problem['confidence'] }
}

export function ProblemForm({ id, topicId }: { id?: string; topicId?: string }) {
  const [f, setF] = useState<Form | undefined>(id ? undefined : { ...blank, ...readDraft(), ...(topicId && { topicId }) })
  const [state, setState] = useState<SaveState>('idle')
  const [tried, setTried] = useState(false)
  const [photos, setPhotos] = useState<Blob[]>([])
  const busy = useRef(false)
  const meta = useLive(async () => ({ subjects: await db.subjects.orderBy('order').toArray(), topics: await db.topics.toArray(), errors: await db.errorCategories.toArray() })).data
  const saver = useMemo(() => createAutosaver<Form>(async v => {
    if (!v.question.trim()) throw new Error('empty')
    await updateProblem(id!, await content(v, false))
  }, setState), [id])
  const tagText = useRef<string>()  // set only when tags were edited
  const tagChain = useRef(Promise.resolve())
  /** One tag write at a time. A failed write keeps the text so it can be retried. */
  const commitTags = () => {
    const job = tagChain.current.then(async () => {
      const text = tagText.current
      if (!id || text === undefined) return
      tagText.current = undefined
      try { const { tagIds } = await content({ ...blank, tags: text }); await updateProblem(id, { tagIds }) }
      catch (e) { tagText.current ??= text; throw e }
    })
    tagChain.current = job.catch(() => {})
    return job
  }
  /** For leaving the page: save the fields, then the tags, retrying a failed save once. */
  const flushAll = async () => {
    await saver.flush()
    if (saver.hasPending()) await saver.flush()
    await commitTags()
    if (saver.hasPending()) toast('Some changes were not saved.', 'error')
  }
  const done = () => run((async () => {
    if (!f!.question.trim()) throw new Error('Enter the question.')
    if (!f!.topicId) throw new Error('Choose a topic.')
    saver.schedule(f!); await saver.flush()
    if (saver.hasPending()) throw new Error('Could not save. Try again.')
    await commitTags()
    if (!tried && f!.status !== 'unattempted') await updateProblem(id!, {}, f!.status as AttemptStatus)
    setGuard(null); toast('Problem saved.'); location.hash = `problem/${id}`
  })())
  useEffect(() => {
    if (id) run(db.problems.get(id).then(async p => {
      if (!p) return
      const tags = (await db.tags.bulkGet(p.tagIds)).map(t => t?.name).filter(Boolean).join(', ')
      setTried(p.totalAttempts > 0)
      const next = { ...blank }
      for (const k of Object.keys(blank) as (keyof Form)[]) next[k] = String((p as unknown as Record<string, unknown>)[k] ?? '')
      setF({ ...next, tags, status: p.attemptStatus })
    }))
    const hide = () => { if (document.visibilityState === 'hidden') run(flushAll()) }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); run(flushAll()) }
  }, [id, saver])
  useGuard(!id && photos.length ? 'Your photos are not saved yet. Leave anyway?' : !id || !f ? null : !f.question.trim() || !f.topicId || state === 'error' ? 'Some changes are not saved. Leave anyway?'
    : !tried && f.status !== 'unattempted' ? 'Your attempt is not recorded until you tap Done. Leave anyway?' : null)
  if (!f || !meta) return null
  const set = (k: keyof Form) => (v: string) => {
    const next = { ...f, [k]: v }; setF(next)
    if (k === 'tags') tagText.current = v
    if (id) saver.schedule(next)
    else try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* draft only */ }
  }
  const subjectOf = (t: string) => meta.subjects.find(s => s.id === meta.topics.find(x => x.id === t)?.subjectId)?.code
  const save = () => {
    if (busy.current) return
    busy.current = true
    run(content({ ...f, question: f.question.trim() || (photos.length ? '(See image)' : '') }).then(c => createProblem(c, f.status as AttemptStatus)).then(async newProblem => {
      try { for (const photo of photos) await addAttachment(newProblem, photo) }
      catch (e) { toast(`The problem was saved, but an image was not: ${(e as Error).message}`, 'error') }
      setGuard(null)
      try { localStorage.removeItem(KEY) } catch { /* draft only */ }
      toast('Problem saved.'); location.hash = `problem/${newProblem}`
    }).finally(() => { busy.current = false }))
  }
  const text = (label: string, k: keyof Form) => <label className="block text-sm text-muted">{label}
    <input className={box + ' text-ink'} value={f[k]} onChange={e => set(k)(e.target.value)} onBlur={k === 'tags' ? () => run(commitTags()) : undefined} /></label>
  const area = (label: string, k: keyof Form, bare?: boolean) => <Area label={label} value={f[k]} set={set(k)} bare={bare} />
  const pills = (label: string, k: keyof Form, options: [string, string][]) => <div><p className="text-sm text-muted">{label}</p><div className="flex flex-wrap gap-2">
    {options.map(([v, t]) => <button type="button" key={v} aria-pressed={f[k] === v} className={`rounded-full border px-3 py-2 text-sm ${f[k] === v ? 'border-indigo-500 bg-indigo-500 text-white' : 'border-line'}`} onClick={() => set(k)(f[k] === v ? '' : v)}>{t}</button>)}</div></div>
  const levels = (v: string[]): [string, string][] => [['', 'Not set'], ...v.map(x => [x, x] as [string, string])]
  const status = state === 'error' ? 'Not saved' : state === 'saving' ? 'Saving…' : id ? (state === 'saved' ? 'Autosaved' : 'Autosave on') : 'Draft autosaved'
  return <div className="space-y-3">
    <div className="flex items-center justify-between"><button className={alt + ' flex gap-1'} onClick={() => history.back()}><ArrowLeft size={18} />Back</button>
      <span role="status" className="rounded-full border border-line px-3 py-1 text-sm">{status}</span></div>
    {!meta.topics.length && <p className="text-muted">Create a topic first: Library, pick a subject, Add topic.</p>}
    <Pick label="Subject and topic (required)" value={f.topicId} set={set('topicId')} options={[['', 'Choose'], ...meta.topics.map(t => [t.id, `${subjectOf(t.id)}: ${t.name}`] as [string, string])]} />
    {!id && <><ImagePicker add={b => setPhotos(list => [...list, b])} />
      {photos.map((b, i) => <div key={i}><AttachmentImage blob={b} /><button className={alt} onClick={() => setPhotos(list => list.filter((_, n) => n !== i))}>Remove image</button></div>)}
      <a className="block text-sm text-indigo-400" href="#import">Or import several from an AI reply</a></>}
    {area(photos.length ? 'Question text (optional with an image)' : 'Original question (or add an image)', 'question', true)}
    {id && !tried && <p className="text-sm text-muted">Your attempt is recorded only when you tap Done.</p>}
    {!tried && <Pick label="Your attempt" value={f.status} set={set('status')} options={[['unattempted', 'Unattempted'], ['incorrect', 'Incorrect'], ['correct', 'Correct on my own'], ['assisted', 'Correct with help']]} />}
    {area('My answer', 'myAnswer')}{area('My explanation', 'myExplanation')}{area('Correct answer', 'correctAnswer')}{area('Correct explanation', 'correctExplanation')}
    {pills('Error classification', 'errorCategoryId', meta.errors.map(e => [e.id, e.name] as [string, string]))}
    {pills('Difficulty', 'difficulty', [['Easy', 'Easy'], ['Medium', 'Medium'], ['Hard', 'Hard']])}
    <details><summary>More details</summary><div className="space-y-3 pt-2">
      {text('Title', 'title')}
      <Pick label="Confidence" value={f.confidence} set={set('confidence')} options={levels(['Low', 'Medium', 'High'])} />
      {area('Exam trap notes', 'examTrap')}
      {text('Source', 'source')}{text('Tags, separated by commas', 'tags')}{area('Personal takeaway', 'takeaway')}
    </div></details>
    {id ? <button className={btn + ' w-full'} onClick={done}>Done</button>
      : <><div className="grid grid-cols-2 gap-3"><button className={alt} onClick={() => history.back()}>Save Draft</button><button className={btn} onClick={save}>Save & Schedule Review</button></div>
        <p className="text-sm text-muted">Typed text is kept as a draft. Photos are kept only after you save.</p></>}
  </div>
}

export function ProblemPage({ id }: { id: string }) {
  const data = useLive(async () => {
    const p = await db.problems.get(id)
    return { p, images: await db.attachments.where('problemId').equals(id).toArray(), tries: await db.practiceAttempts.where('problemId').equals(id).toArray(), others: await db.problems.toArray(), history: await db.reviewRecords.where('problemId').equals(id).toArray(),
      error: p?.errorCategoryId ? (await db.errorCategories.get(p.errorCategoryId))?.name : undefined }
  }, [id]).data
  const [full, setFull] = useState(false)
  useEffect(() => { storageNearlyFull().then(setFull) }, [data?.images.length])
  if (!data?.p) return <p className="text-muted">Problem not available.</p>
  const p = data.p
  const show = (title: string, value: string) => value && <Section title={title}><p className={box + ' whitespace-pre-wrap break-words' + (title === 'Question' ? '' : ' font-mono text-sm')}>{value}</p></Section>
  return <div className="space-y-4">
    <p className="text-muted">{p.masteryStatus}, {p.attemptStatus}, next review {p.nextReviewDate}{data.error ? `, ${data.error}` : ''}</p>
    <div className="flex gap-2"><a className={btn} href={`#edit/${id}`}>Edit</a>
      <button className={alt} onClick={() => run(db.problems.update(id, { favorite: !p.favorite }))}>{p.favorite ? 'Remove favorite' : 'Favorite'}</button></div>
    {show('Question', p.question)}{show('My answer', p.myAnswer)}{show('My explanation', p.myExplanation)}{show('Correct answer', p.correctAnswer)}
    {show('Correct explanation', p.correctExplanation)}{show('Exam trap', p.examTrap ?? '')}{show('Takeaway', p.takeaway)}{show('Source', p.source)}
    <Section title="Attachments">
      {data.images.map(a => <div key={a.id}><AttachmentImage blob={a.blob} />
        <button className={alt} onClick={() => { if (confirm('Remove this image?')) run(removeAttachment(a.id)) }}>Remove image</button></div>)}
      {full && <p className="text-amber-500">Phone storage for this app is over 80% full.</p>}
      <ImagePicker add={b => run(addAttachment(id, b))} />
    </Section>
    <ProblemLinks p={p} />
    <AttachedSchedules problemId={id} />
    <Section title="Related problems">
      {data.others.filter(o => p.relatedIds?.includes(o.id)).map(o => <div key={o.id} className="flex items-center gap-2"><a className={box + ' flex-1'} href={`#problem/${o.id}`}>{(o.title || o.question).slice(0, 60)}</a>
        <button className={alt} onClick={() => run(setRelated(id, o.id, false))}>Unlink</button></div>)}
      <Pick label="Link a similar or prerequisite problem" value="" set={v => { if (v) run(setRelated(id, v, true)) }}
        options={[['', 'Choose'], ...data.others.filter(o => o.id !== id && !p.relatedIds?.includes(o.id)).map(o => [o.id, (o.title || o.question).slice(0, 60)] as [string, string])]} />
    </Section>
    <a className={alt + ' inline-block'} href={`#print/p-${id}`}>Print this problem</a>
    <Section title="Practice attempts">{data.tries.map(t => <p key={t.id} className="whitespace-pre-wrap">{new Date(t.createdAt).toLocaleDateString()}: {t.skipped ? 'skipped' : t.rating}{t.answer && `\n${t.answer}`}</p>)}</Section>
    <Section title="Review history">{data.history.length ? data.history.map(h => <p key={h.id}>{h.localDate}: {h.rating}{h.difficultyBefore ? `, looked ${h.difficultyBefore}` : ''}{h.difficultyAfter ? `, felt ${h.difficultyAfter}` : ''}</p>) : <p className="text-muted">No reviews yet.</p>}</Section>
    <button className={alt + ' text-rose-500'} onClick={() => { if (confirm('Delete this problem, its images and its history?')) run(deleteProblem(id).then(() => { toast('Problem deleted.'); location.hash = `topic/${p.topicId}` })) }}>Delete problem</button>
  </div>
}

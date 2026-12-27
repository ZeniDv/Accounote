import { useState } from 'react'
import { ChevronRight, CircleHelp, FlaskConical, ListChecks, Play } from 'lucide-react'
import { db } from './db'
import { hasDemo, loadDemo, removeDemo } from './demo'
import { replayTutorial } from './onboarding'
import { hasPin, checkPin, removePin, savePin } from './pin'
import { toast } from './toast'
import { alt, box, Row, run } from './ui'
import { useLive } from './useLive'

export function HelpTools() {
  const d = useLive(async () => ({ demo: await hasDemo(), checklist: (await db.settings.get('checklist'))?.value !== 'off' })).data
  if (!d) return null
  const demo = () => {
    if (!d.demo) run(loadDemo().then(() => toast('Sample data added under FAR.')))
    else if (confirm('Remove the sample records, including any edits to them? Your own records stay.')) run(removeDemo().then(() => toast('Sample data removed.')))
  }
  return <div className="rows">
    <a className="block" href="#help"><Row icon={CircleHelp} title="Help Center" end={<ChevronRight />} /></a>
    <button className="w-full text-left" onClick={replayTutorial}><Row icon={Play} title="Replay tutorial" end={<ChevronRight />} /></button>
    <label className="block"><Row icon={ListChecks} title="Getting Started checklist" subtitle="Show on Home" end={<input type="checkbox" className="h-5 w-5" checked={d.checklist} onChange={e => run(db.settings.put({ key: 'checklist', value: e.target.checked ? 'on' : 'off' }))} />} /></label>
    <button className="w-full text-left" onClick={demo}><Row icon={FlaskConical} title={d.demo ? 'Remove demo data' : 'Load demo data'} subtitle="Sample records to explore with" end={<ChevronRight />} /></button>
  </div>
}
export function PinSettings() {
  const [on, setOn] = useState(hasPin)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const field = (label: string, value: string, set: (v: string) => void) => <label className="block text-sm text-muted">{label}
    <input type="password" inputMode="numeric" autoComplete="off" className={box + ' text-ink'} value={value} onChange={e => set(e.target.value)} /></label>
  const apply = (job: () => Promise<void> | void, done: string) => run((async () => {
    if (on && !await checkPin(current)) throw new Error('The current PIN is wrong.')
    await job(); setOn(hasPin()); setCurrent(''); setNext(''); toast(done)
  })())
  return <div className="space-y-2">
    <p className="text-xs text-muted">This only locks the screen and does not encrypt your data. A forgotten PIN means clearing the site’s data and restoring a backup ZIP.</p>
    {on && field('Current PIN', current, setCurrent)}{field(on ? 'New PIN (4 to 8 digits)' : 'PIN (4 to 8 digits)', next, setNext)}
    <div className="flex gap-2"><button className={alt} onClick={() => apply(() => savePin(next), 'PIN saved.')}>{on ? 'Change PIN' : 'Set PIN'}</button>
      {on && <button className={alt} onClick={() => apply(removePin, 'PIN removed.')}>Turn off</button>}</div>
  </div>
}

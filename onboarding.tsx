import { useEffect, useState } from 'react'
import { db } from './db'
import { useLive } from './useLive'
import { alt, btn, card, run } from './ui'

const steps: [string, string, string][] = [
  ['home', 'Dashboard', 'See what is due today, your weak topics and your study numbers.'],
  ['library', 'Library', 'Add topics under each subject, then log problems with your answer and the solution.'],
  ['review', 'Review', 'Solve first, reveal the solution, then rate yourself honestly. That sets the next review date.'],
  ['progress', 'Progress', 'Accuracy comes only from real attempts. Concept understanding is tracked separately.'],
  ['settings', 'Backup', 'Your data lives on this phone. Download a backup ZIP regularly and keep a copy elsewhere.'],
]
export const replayTutorial = () => dispatchEvent(new Event('tutorial'))

export function Tutorial() {
  const [step, setStep] = useState<number>()
  useEffect(() => {
    const start = () => { setStep(0); location.hash = steps[0][0] }
    addEventListener('tutorial', start)
    run(db.settings.get('tutorialSeen').then(s => { if (!s) setStep(0) }))
    return () => removeEventListener('tutorial', start)
  }, [])
  if (step === undefined) return null
  const [, title, text] = steps[step]
  const finish = () => { setStep(undefined); location.hash = 'home'; run(db.settings.put({ key: 'tutorialSeen', value: 'yes' })) }
  return <div role="dialog" aria-label="Tutorial" className={card + ' fixed inset-x-4 bottom-24 z-30 mx-auto max-w-md space-y-2 border-indigo-500 shadow-lg'}>
    <p className="text-sm text-muted">{step + 1} of {steps.length}</p><h2 className="font-bold">{title}</h2><p>{text}</p>
    <div className="flex justify-between"><button className={alt} onClick={finish}>Skip</button>
      <button className={btn} onClick={() => { if (step === steps.length - 1) return finish(); setStep(step + 1); location.hash = steps[step + 1][0] }}>{step === steps.length - 1 ? 'Finish' : 'Next'}</button></div>
  </div>
}

export function Checklist() {
  const d = useLive(async () => ({ off: (await db.settings.get('checklist'))?.value === 'off', items: [
    ['Add a topic', await db.topics.count() > 0, 'library'], ['Log a problem', await db.problems.count() > 0, 'log'],
    ['Review a problem', await db.reviewRecords.count() > 0, 'review'], ['Write a concept note', await db.conceptNotes.count() > 0, 'concepts'],
    ['Download a backup', !!await db.settings.get('lastBackup'), 'settings']] as [string, boolean, string][] })).data
  if (!d || d.off || d.items.every(i => i[1])) return null
  return <div className={card + ' space-y-2'}><div className="flex justify-between"><h2 className="font-bold">Getting started</h2>
    <button className="text-sm text-muted" onClick={() => run(db.settings.put({ key: 'checklist', value: 'off' }))}>Dismiss</button></div>
    {d.items.map(([label, done, to]) => <a key={label} className="block" href={`#${to}`}>{done ? '✓' : '○'} {label}</a>)}</div>
}

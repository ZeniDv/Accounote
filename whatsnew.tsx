import { useEffect, useState } from 'react'
import { db } from './db'
import { releases, releasesToShow } from './releases'
import { btn, run } from './ui'
import { VERSION } from './version'

export function WhatsNew() {
  const [list, setList] = useState<typeof releases>([])
  useEffect(() => {
    run((async () => {
      const seen = (await db.settings.get('lastSeenAppVersion'))?.value
      const existing = !!(await db.settings.get('tutorialSeen') || await db.settings.get('theme') || await db.settings.get('lastBackup') || await db.topics.count())
      const show = releasesToShow(seen, VERSION, existing)
      if (show.length) setList(show)
      else await db.settings.put({ key: 'lastSeenAppVersion', value: VERSION })
    })())
  }, [])
  if (!list.length) return null
  const close = () => { setList([]); run(db.settings.put({ key: 'lastSeenAppVersion', value: VERSION })) }
  return <div role="dialog" aria-label="What's new" className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
    <div className="surface w-full max-w-sm space-y-3 p-4"><h2 className="text-lg font-bold">What’s New in v{VERSION}</h2>
      <ul className="list-disc space-y-1 pl-5">{list.flatMap(r => r.items).map(i => <li key={i}>{i}</li>)}</ul>
      <button className={btn + ' w-full'} onClick={close}>Got it</button></div></div>
}

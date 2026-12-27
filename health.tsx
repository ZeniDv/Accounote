import { useEffect, useState } from 'react'
import { db } from './db'
import { btn } from './ui'

/** Checks that the database opens and its main stores read. It never deletes anything. */
export function Health() {
  const [message, setMessage] = useState('')
  useEffect(() => {
    const stale = () => setMessage('Accounote was updated in another window. Reload to continue.')
    const blocked = () => setMessage('Close other Accounote tabs or windows to finish updating, then reload.')
    addEventListener('db-stale', stale); addEventListener('db-blocked', blocked)
    db.open().then(() => Promise.all([db.problems, db.attachments, db.conceptNotes, db.settings].map(t => db.table(t.name).count()))).catch((e: Error) => setMessage(
      e.name === 'VersionError' ? 'Your data was saved by a newer version. Connect to the internet and reload to get it.'
        : /quota/i.test(e.name) ? 'Phone storage is full. Free some space, then reload. Do not clear this site’s data.'
        : `Your data could not be opened. Do not clear site data. (${e.name})`))
    return () => { removeEventListener('db-stale', stale); removeEventListener('db-blocked', blocked) }
  }, [])
  if (!message) return null
  return <div role="alert" className="surface fixed inset-x-4 top-4 z-40 space-y-2 p-3"><p>{message}</p><button className={btn} onClick={() => location.reload()}>Reload</button></div>
}

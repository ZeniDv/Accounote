import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { downloadBackup } from './backupDb'
import { getGuard, setGuard } from './guard'
import { toast } from './toast'
import { alt, btn, run } from './ui'

let registration: ServiceWorkerRegistration | undefined

export async function checkForUpdates() {
  if (!registration) return 'Update checks are not available in this browser.'
  if (!navigator.onLine) return 'You are offline. The current version keeps working.'
  try { await registration.update() } catch { return 'Could not check. The current version keeps working.' }
  dispatchEvent(new Event('show-update'))
  return registration.waiting || registration.installing ? 'A new version is downloading or ready.' : 'You have the latest version.'
}

export function Updater() {
  const [later, setLater] = useState(false)
  const [busy, setBusy] = useState(false)
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url: string, r?: ServiceWorkerRegistration) { registration = r },
  })
  useEffect(() => {
    const check = () => { if (document.visibilityState === 'visible' && navigator.onLine) registration?.update().catch(() => {}) }
    const show = () => setLater(false)
    const timer = setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', check); addEventListener('show-update', show)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); removeEventListener('show-update', show) }
  }, [])
  if (!needRefresh || later) return null
  const update = () => {
    const warning = getGuard()
    if (warning && !confirm('You have work in progress. ' + warning)) return
    setGuard(null); setBusy(true)
    setTimeout(() => run(updateServiceWorker(true)), 900) // lets pending autosaves finish
  }
  return <div role="status" className="surface fixed inset-x-4 top-4 z-30 mx-auto max-w-md space-y-2 p-3">
    <p className="font-semibold">A new version is ready.</p>
    <div className="flex flex-wrap gap-2"><button className={btn} disabled={busy} onClick={update}>Update Now</button>
      <button className={alt} onClick={() => setLater(true)}>Later</button>
      <button className={alt} disabled={busy} onClick={() => run(downloadBackup().then(() => toast('Backup created. Check your Downloads.')))}>Backup First (.zip)</button></div>
  </div>
}

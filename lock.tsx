import { useEffect, useRef, useState } from 'react'
import { checkPin, hasPin } from './pin'
import { box, btn, card } from './ui'

export function Lock() {
  const [locked, setLocked] = useState(() => hasPin())
  const [pin, setPin] = useState('')
  const [message, setMessage] = useState('')
  const [fails, setFails] = useState(0)
  const [wait, setWait] = useState(false)
  const cooldown = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(cooldown.current), [])
  useEffect(() => {
    let hiddenAt = 0
    const watch = () => { if (document.visibilityState === 'hidden') hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 60000 && hasPin()) setLocked(true) }
    document.addEventListener('visibilitychange', watch)
    return () => document.removeEventListener('visibilitychange', watch)
  }, [])
  useEffect(() => { const app = document.getElementById('app'); if (app) app.inert = locked }, [locked])
  if (!locked) return null
  const open = async () => {
    if (await checkPin(pin)) { setLocked(false); setFails(0); setMessage('') }
    else {
      setFails(fails + 1); setMessage('Wrong PIN.')
      if (fails >= 4) { setWait(true); setMessage('Too many tries. Wait 30 seconds.'); cooldown.current = setTimeout(() => { setWait(false); setFails(0); setMessage('') }, 30000) }
    }
    setPin('')
  }
  return <div role="dialog" aria-label="App locked" className="fixed inset-0 z-50 flex items-center justify-center bg-bg p-6">
    <div className={card + ' w-full max-w-xs space-y-3'}>
      <p className="font-bold">Accounote is locked</p>
      <input aria-label="PIN" type="password" inputMode="numeric" autoFocus className={box} value={pin} onChange={e => setPin(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !wait) open() }} />
      <button className={btn + ' w-full'} disabled={wait || !pin} onClick={open}>Unlock</button>
      <p role="alert" className="text-rose-500">{message}</p>
      <details><summary className="text-sm text-muted">Forgot your PIN?</summary><p className="text-sm text-muted">The PIN cannot be recovered. Clear this site’s data in your browser settings, then restore an off-device backup ZIP. Clearing also deletes local snapshots, so without a ZIP your records are lost.</p></details>
    </div></div>
}

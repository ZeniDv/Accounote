import { useEffect, useState } from 'react'
// Imported by main.tsx so the event is caught even before Settings opens.
let prompt: any = null
let installed = false
const changed = () => dispatchEvent(new Event('installchange'))
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; changed() })
addEventListener('appinstalled', () => { installed = true; prompt = null; changed() })
export function useInstall() {
  const [, tick] = useState(0)
  useEffect(() => { const f = () => tick(n => n + 1); addEventListener('installchange', f); return () => removeEventListener('installchange', f) }, [])
  return {
    installed: installed || matchMedia('(display-mode: standalone)').matches,
    install: prompt ? async () => { const p = prompt; prompt = null; await p.prompt(); changed() } : null,
  }
}

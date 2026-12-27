import { useEffect } from 'react'
// Imported by main.tsx before App, so this listener runs ahead of the router's.
let warning: string | null = null
let reverting = false
export const getGuard = () => warning
export const setGuard = (message: string | null) => { warning = message }
addEventListener('hashchange', e => {
  if (reverting) { reverting = false; e.stopImmediatePropagation(); return }
  if (!warning) return
  if (confirm(warning)) { warning = null; return }
  e.stopImmediatePropagation(); reverting = true; location.replace(e.oldURL)
})
addEventListener('beforeunload', e => { if (warning) e.preventDefault() })
export function useGuard(message: string | null) {
  useEffect(() => { setGuard(message); return () => setGuard(null) }, [message])
}

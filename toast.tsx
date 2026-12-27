import { useEffect, useState } from 'react'
export function toast(message: string, kind: 'ok' | 'error' = 'ok') { dispatchEvent(new CustomEvent('toast', { detail: { message, kind } })) }
export function Toaster() {
  const [t, set] = useState<{ message: string; kind: string }>()
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const show = (e: Event) => { const d = (e as CustomEvent).detail; set(d); clearTimeout(timer); timer = setTimeout(() => set(undefined), d.kind === 'error' ? 8000 : 3000) }
    addEventListener('toast', show)
    return () => { removeEventListener('toast', show); clearTimeout(timer) }
  }, [])
  return <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 top-20 z-20 flex justify-center">
    {t && <p className={`rounded-xl border bg-card p-3 shadow-lg ${t.kind === 'error' ? 'border-rose-500' : 'border-emerald-500'}`}>{t.message}</p>}</div>
}

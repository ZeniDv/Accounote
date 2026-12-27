import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'
export function useLive<T>(query: () => Promise<T>, deps: unknown[] = []) {
  const [state, set] = useState<{ data?: T; error?: string }>({})
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: data => set({ data }), error: e => set({ error: String(e) }) })
    return () => sub.unsubscribe()
  }, deps)
  return state
}

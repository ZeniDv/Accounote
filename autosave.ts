export type SaveState = 'idle'|'saving'|'saved'|'error'
/** Debounced, ordered saves. A failed value stays pending so flush() can retry it. */
export function createAutosaver<T>(save: (v: T) => Promise<unknown>, onState: (s: SaveState) => void = () => {}, delay = 600) {
  let pending: { v: T } | undefined, timer: ReturnType<typeof setTimeout> | undefined, chain = Promise.resolve()
  const flush = () => {
    clearTimeout(timer)
    chain = chain.then(async () => {
      const job = pending; if (!job) return
      pending = undefined; onState('saving')
      try { await save(job.v); onState('saved') } catch { pending ??= job; onState('error') }
    })
    return chain
  }
  return { flush, hasPending: () => !!pending, schedule(v: T) { pending = { v }; clearTimeout(timer); timer = setTimeout(flush, delay) } }
}

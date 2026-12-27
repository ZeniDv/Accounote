import { addDays, localDate } from './dates'
export type AutoSchedule = 'manual' | 'daily' | 'weekly'
export function isDue(schedule: AutoSchedule, lastIso: string | undefined, today: string) {
  if (schedule === 'manual') return false
  if (!lastIso) return true
  return localDate(new Date(lastIso)) <= addDays(today, schedule === 'daily' ? -1 : -7)
}
/** ids to delete so only the newest `keep` remain */
export const toPrune = (items: { id: string; createdAt: string }[], keep: number) =>
  [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(Math.min(5, Math.max(3, keep))).map(x => x.id)
export async function sha256(bytes: Uint8Array) {
  const hash = await crypto.subtle.digest('SHA-256', bytes as BufferSource)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
}

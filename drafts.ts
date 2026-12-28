import type { Inputs, Kind } from './amortization'
import { localDate } from './dates'
import type { SavedSchedule } from './types'

/** Unfinished calculator work, one draft per tool, kept on this device. */
export interface Draft { f: Inputs; name: string; target: string; id?: string; learn: boolean }
const key = (kind: string) => `accounote-calc-${kind}`
export const blankDraft = (kind: Kind): Draft => ({ name: '', target: '', learn: false,
  f: { kind, amount: '', stated: '', market: '', years: '', perYear: '1', timing: 'end', start: localDate(), rounding: 'cents', method: 'effective', payment: '', usefulLife: '' } })
export function readDraft(kind: Kind): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(key(kind)) ?? 'null')
    if (d?.f) return { ...blankDraft(kind), ...d, f: { ...blankDraft(kind).f, ...d.f, kind } }
  } catch { /* start fresh */ }
  return blankDraft(kind)
}
export function writeDraft(d: Draft) { try { localStorage.setItem(key(d.f.kind), JSON.stringify(d)) } catch { /* storage unavailable */ } }
export function draftFrom(s: SavedSchedule, kind: Kind): Draft {
  return { ...blankDraft(kind), f: { ...blankDraft(kind).f, ...s.inputs, kind }, name: s.name, target: s.problemId ?? '', id: s.id }
}

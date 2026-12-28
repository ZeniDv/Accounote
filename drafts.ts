import type { Inputs, Kind } from './amortization'
import { localDate } from './dates'
import type { SavedSchedule } from './types'

/** Unfinished calculator work, one draft per tool, kept on this device. */
export interface Draft { f: Inputs; name: string; target: string; id?: string; learn: boolean }
const key = (kind: string) => `accounote-calc-${kind}`
export const blankDraft = (kind: Kind): Draft => ({ name: '', target: '', learn: false,
  f: { kind, amount: '', stated: '', market: '', years: '', perYear: '1', timing: 'end', start: localDate(), rounding: 'cents', method: 'effective', payment: '', usefulLife: '', price: '', directCosts: '', incentives: '', residual: '' } })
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

export interface ToolDraft { v: Record<string, string>; name: string; target: string; id?: string; learn: boolean }
export function readToolDraft(tool: string, defaults: Record<string, string>): ToolDraft {
  const blank: ToolDraft = { v: { ...defaults }, name: '', target: '', learn: false }
  try {
    const d = JSON.parse(localStorage.getItem(key(tool)) ?? 'null')
    if (d?.v) return { ...blank, ...d, v: { ...defaults, ...d.v } }
  } catch { /* start fresh */ }
  return blank
}
export function writeToolDraft(tool: string, d: ToolDraft) { try { localStorage.setItem(key(tool), JSON.stringify(d)) } catch { /* storage unavailable */ } }
/** Loads a saved record into its tool's draft and goes there. Returns the tool id. */
export function openSaved(s: SavedSchedule) {
  const tool = s.tool ?? s.inputs.kind ?? ''
  if (tool === 'loan' || tool === 'bond' || tool === 'lease') { writeDraft(draftFrom(s, tool)); location.hash = `amortize/${tool}` }
  else if (tool) { writeToolDraft(tool, { v: s.inputs, name: s.name, target: s.problemId ?? '', id: s.id, learn: false }); location.hash = `tool/${tool}` }
  scrollTo(0, 0)
  return tool
}

import type { Explanation } from './explain'
export type Values = Record<string, string>
export interface Field { key: string; label: string; options?: [string, string][]; type?: 'date' | 'flows' | 'items'; signed?: boolean; show?: (v: Values) => boolean }
export interface Output { summary: [string, string][]; columns: string[]; rows: (string | number)[][]; explanation: Explanation; warnings: string[] }
export interface Tool { id: string; name: string; defaults: Values; fields: Field[]; ready: (v: Values) => boolean; normalize?: (v: Values) => Values; compute: (v: Values) => Output }
export function num(v: string | undefined, name: string) {
  const n = Number((v ?? '').replace(/[,₱% ]/g, ''))
  if (!(v ?? '').trim() || !Number.isFinite(n) || n < 0) throw new Error(`Enter a valid ${name}.`)
  return n
}

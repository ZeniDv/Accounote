import { v4 } from 'uuid'
export const newId = (): string => globalThis.crypto?.randomUUID?.() ?? v4()

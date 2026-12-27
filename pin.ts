const KEY = 'accounote-pin' // kept outside the database so backups never carry it
const hex = (b: Uint8Array) => Array.from(b, x => x.toString(16).padStart(2, '0')).join('')
export async function hashPin(pin: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, key, 256)))
}
export const validPin = (pin: string) => /^\d{4,8}$/.test(pin)
export const hasPin = () => !!localStorage.getItem(KEY)
export async function savePin(pin: string) {
  if (!validPin(pin)) throw new Error('Use 4 to 8 digits.')
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
  localStorage.setItem(KEY, JSON.stringify({ salt, hash: await hashPin(pin, salt) }))
}
export async function checkPin(pin: string) {
  const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  return !s || await hashPin(pin, s.salt) === s.hash
}
export const removePin = () => localStorage.removeItem(KEY)

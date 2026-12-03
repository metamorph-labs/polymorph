/**
 * How strong a password is, from 0 to 4, and what would make it stronger. The score counts
 * length and variety. It names no word list, so it is a hint and not a promise.
 */

export interface Strength {
  /** 0 for nothing typed or too short, up to 4. */
  score: 0 | 1 | 2 | 3 | 4
  /** Which of the hints the password meets. */
  met: { length: boolean; mixed: boolean; digit: boolean; symbol: boolean }
}

export const MIN_LENGTH = 10

const COMMON = ['password', '12345678', 'qwerty', 'letmein', 'fennel', 'invoice']

export function strengthOf(password: string): Strength {
  const met = {
    length: password.length >= MIN_LENGTH,
    mixed: /[a-z]/.test(password) && /[A-Z]/.test(password),
    digit: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  }
  if (password.length === 0) return { score: 0, met }
  const lower = password.toLowerCase()
  if (!met.length || COMMON.some((word) => lower.includes(word))) return { score: 1, met }
  const variety = Number(met.mixed) + Number(met.digit) + Number(met.symbol)
  const long = password.length >= 14 ? 1 : 0
  const score = Math.min(4, Math.max(2, 1 + variety + long))
  return { score: score as 2 | 3 | 4, met }
}

/**
 * A digest of a password, so the stored document does not hold the text. It is not a
 * cryptographic hash: the demo keeps nothing secret and sends nothing anywhere.
 */
export function digest(password: string): string {
  let a = 0x811c9dc5
  let b = 0x01000193
  for (let index = 0; index < password.length; index += 1) {
    const code = password.charCodeAt(index)
    a = Math.imul(a ^ code, 0x01000193) >>> 0
    b = Math.imul(b + code, 0x85ebca6b) >>> 0
  }
  return `${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}`
}

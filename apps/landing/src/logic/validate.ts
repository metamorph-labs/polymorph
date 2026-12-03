/** The checks every form shares. Each returns the fault's key, or null. */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const isEmail = (text: string): boolean => EMAIL.test(text.trim())

export const normalEmail = (text: string): string => text.trim().toLowerCase()

/** A six-digit code from a number between 0 and 1. */
export function codeFrom(random: number): string {
  return String(Math.floor(random * 900_000) + 100_000)
}

/** A code as it is read: `482 913`. */
export const spaced = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`

/** An id that does not repeat within the document. */
export function makeId(prefix: string, random: number, at: string): string {
  return `${prefix}-${new Date(at).getTime().toString(36)}${Math.floor(random * 1296)
    .toString(36)
    .padStart(2, '0')}`
}

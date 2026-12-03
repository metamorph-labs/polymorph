/**
 * The numbers the simulation draws. Each is a function of a text key, so the same service at the
 * same moment reads the same on every page and after a reload, and nothing has to be stored.
 */

/** A 32-bit hash of a text (FNV-1a). */
export function hash(text: string): number {
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index)
    value = Math.imul(value, 0x01000193)
  }
  // The final mix spreads keys that differ only in their last characters.
  value ^= value >>> 16
  value = Math.imul(value, 0x85ebca6b)
  value ^= value >>> 13
  return value >>> 0
}

/** A number from 0 up to 1 for a key. */
export function unit(key: string): number {
  return hash(key) / 0x1_0000_0000
}

/** A whole number from `min` to `max`, both included, for a key. */
export function between(key: string, min: number, max: number): number {
  return min + Math.floor(unit(key) * (max - min + 1))
}

/** One of `items` for a key. */
export function pick<Item>(key: string, items: readonly Item[]): Item {
  const item = items[Math.floor(unit(key) * items.length)]
  if (item === undefined) throw new Error('ops: pick from an empty list')
  return item
}

/** A stream of numbers from 0 up to 1 that a seed fixes (mulberry32). */
export function stream(seed: string): () => number {
  let state = hash(seed)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000
  }
}

/**
 * Noise that moves smoothly: the value at `t` lies between the values the two nearest periods
 * drew, so a line through it has no steps. From -1 to 1.
 */
export function drift(key: string, t: number, periodMs: number): number {
  const at = t / periodMs
  const whole = Math.floor(at)
  const part = at - whole
  const eased = part * part * (3 - 2 * part)
  const from = unit(`${key}:${whole}`) * 2 - 1
  const to = unit(`${key}:${whole + 1}`) * 2 - 1
  return from + (to - from) * eased
}

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'

/** A token of `length` characters for a key, in an alphabet with no look-alikes. */
export function token(key: string, length: number): string {
  const next = stream(key)
  let text = ''
  for (let index = 0; index < length; index += 1) {
    text += ALPHABET[Math.floor(next() * ALPHABET.length)]
  }
  return text
}

/**
 * The numbers the seeded data draws. A seed fixes the whole stream, so the same seed day gives
 * the same accounts and events on every load.
 */

/** A 32-bit hash of a text (FNV-1a, with a final mix). */
export function hash(text: string): number {
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index)
    value = Math.imul(value, 0x01000193)
  }
  value ^= value >>> 16
  value = Math.imul(value, 0x85ebca6b)
  value ^= value >>> 13
  return value >>> 0
}

export interface Random {
  /** A number from 0 up to 1. */
  next: () => number
  /** A whole number from `min` to `max`, both included. */
  between: (min: number, max: number) => number
  /** True with the given probability. */
  chance: (probability: number) => boolean
  /** The index of one weight, drawn in proportion to the weights. */
  weighted: (weights: readonly number[]) => number
  /** A whole number near `mean`, never below zero. */
  around: (mean: number) => number
}

/** A stream of numbers that a seed fixes (mulberry32). */
export function random(seed: string): Random {
  let state = hash(seed)
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000
  }
  return {
    next,
    between: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (probability) => next() < probability,
    weighted: (weights) => {
      let total = 0
      for (const weight of weights) total += weight
      let at = next() * total
      for (let index = 0; index < weights.length; index += 1) {
        at -= weights[index] ?? 0
        if (at < 0) return index
      }
      return weights.length - 1
    },
    around: (mean) => {
      // The whole part of the mean, and one more with the chance its fraction gives, spread by a
      // second draw so that two days with the same mean differ.
      const spread = mean * (0.7 + next() * 0.6)
      const whole = Math.floor(spread)
      return whole + (next() < spread - whole ? 1 : 0)
    },
  }
}

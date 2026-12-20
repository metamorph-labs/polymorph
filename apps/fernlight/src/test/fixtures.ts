import { buildSeed } from '../data/seed'
import type { Seed } from '../data/types'
import type { Pace } from '../state/store'

/** The instant every test resolves the seed against: a Wednesday afternoon, UTC. */
export const NOW = '2026-03-04T14:30:00.000Z'

let held: Seed | undefined

/** The seed at `NOW`, built once. */
export function seed(): Seed {
  held ??= buildSeed(NOW)
  return held
}

/** Waits a test does not sit through. */
export const FAST: Pace = { loadMs: 0, fileMs: 0, soundMs: 0 }

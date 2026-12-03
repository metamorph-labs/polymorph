import { buildSeed } from '../data/seed'
import type { Seed } from '../data/types'

/** The instant every test resolves the seed against: a Wednesday afternoon, UTC. */
export const NOW = '2026-03-04T14:30:00.000Z'

let held: Seed | undefined

/** The seed at `NOW`, built once. */
export function seed(): Seed {
  held ??= buildSeed(NOW)
  return held
}

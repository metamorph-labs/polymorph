import { buildSeed } from '../data/seed'
import type { Seed } from '../data/types'
import type { Pace } from '../state/store'

/** The instant every test resolves the seed against: a Wednesday afternoon, UTC. */
export const NOW = '2026-03-04T14:30:00.000Z'

const seeds = new Map<string, Seed>()

/** The seed for a persona at `NOW`, built once. */
export function seedFor(personaId: string): Seed {
  const held = seeds.get(personaId)
  if (held !== undefined) return held
  const seed = buildSeed(NOW, personaId)
  seeds.set(personaId, seed)
  return seed
}

/** Waits a test does not sit through: the mailbox is loaded, and nothing arrives by itself. */
export const FAST: Pace = { loadMs: 0, undoMs: 30, replyMs: 30, arrivalMs: 0, tickMs: 60_000 }

/** An undo window long enough to press Undo in. */
export const SLOW_SEND: Pace = { ...FAST, undoMs: 4000 }

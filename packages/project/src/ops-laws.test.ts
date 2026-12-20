import { describe, expect, it } from 'vitest'

import type { Project } from './model'
import { apply, applyAll, OPERATION_TYPES, type OperationType } from './ops'
import { generate, random } from './testing/random'
import {
  canonical,
  counterIds,
  deepFreeze,
  REGISTRY,
  same,
  starterProject,
  wholeProjectFaults,
} from './testing/starter'

/**
 * The laws every operation keeps, over sequences a seeded generator makes on the starter project.
 *
 * - An operation that applies leaves a project the whole-project check accepts. That check reads
 *   every screen, block, system and palette, where `apply` checks only what the operation
 *   touched, so an operation that reached further than it said is caught here.
 * - Applying an operation and then its inverse gives back a project equal to the first, key for
 *   key and byte for byte. The same holds for a whole sequence and its inverse group.
 * - A refused operation returns the very project it was given, which is frozen, so a change made
 *   in place throws.
 *
 * Each failure names its seed, which reproduces the sequence.
 */

const ctx = { registry: REGISTRY }
const SEQUENCES = 1000
const LENGTH = 4

/** The whole-project check, read again only for the parts an operation made anew. */
const checked = new WeakMap<Project, string>()
function lawful(project: Project): string {
  const known = checked.get(project)
  if (known !== undefined) return known
  const faults = JSON.stringify(wholeProjectFaults(project))
  checked.set(project, faults)
  return faults
}

describe('operations over generated sequences', () => {
  const tally = { applied: 0, refused: 0, groups: 0 }
  const seen = new Set<string>()
  const appliedTypes = new Set<OperationType>()

  it(
    `keep the project lawful, undo exactly and refuse without a trace (${SEQUENCES} sequences)`,
    { timeout: 120_000 },
    () => {
      const start = deepFreeze(starterProject())
      expect(lawful(start)).toBe('[]')
      for (let seed = 1; seed <= SEQUENCES; seed += 1) {
        const rand = random(seed)
        const make = counterIds(seed * 1000)
        let project = start
        const groups: {
          ops: Parameters<typeof applyAll>[1]
          inverse: Parameters<typeof applyAll>[1]
        }[] = []
        for (let step = 0; step < LENGTH; step += 1) {
          const { label, ops } = generate(project, rand, REGISTRY, make)
          seen.add(label)
          const result =
            ops.length === 1 ? apply(project, ops[0]!, ctx) : applyAll(project, ops, ctx)
          if (!result.ok) {
            tally.refused += 1
            expect(result.project, `seed ${seed}, step ${step}: ${label}`).toBe(project)
            continue
          }
          tally.applied += 1
          if (ops.length > 1) tally.groups += 1
          for (const op of ops) appliedTypes.add(op.type)
          const next = deepFreeze(result.project)
          expect(lawful(next), `seed ${seed}, step ${step}: ${label} ${JSON.stringify(ops)}`).toBe(
            '[]',
          )
          const inverse = 'inverse' in result ? result.inverse : []
          const group = Array.isArray(inverse) ? inverse : [inverse]
          const back = applyAll(next, group, ctx)
          expect(back.ok, `seed ${seed}, step ${step}: ${label} undo ${JSON.stringify(back)}`).toBe(
            true,
          )
          expect(canonical(back.project), `seed ${seed}, step ${step}: ${label} undo`).toBe(
            canonical(project),
          )
          groups.push({ ops, inverse: group })
          project = next
        }
        // The whole sequence, undone as one group, gives back the starter.
        const reverse = [...groups].reverse().flatMap((group) => group.inverse)
        const back = applyAll(project, reverse, ctx)
        expect(back.ok, `seed ${seed}: the sequence undone`).toBe(true)
        if (!same(back.project, start)) {
          expect(canonical(back.project), `seed ${seed}: the sequence undone`).toBe(
            canonical(start),
          )
        }
        // And redone as one group, gives the end again.
        const forward = groups.flatMap((group) => group.ops)
        const again = applyAll(start, forward, ctx)
        expect(again.ok, `seed ${seed}: the sequence redone`).toBe(true)
        expect(canonical(again.project), `seed ${seed}: the sequence redone`).toBe(
          canonical(project),
        )
      }
    },
  )

  it('make most of what they try, and try every kind of change', () => {
    expect(tally.applied).toBeGreaterThan(tally.refused)
    expect(tally.groups).toBeGreaterThan(0)
    const untried = OPERATION_TYPES.filter((type) => !appliedTypes.has(type))
    expect(untried).toEqual([])
    expect(seen.size).toBeGreaterThan(20)
  })
})

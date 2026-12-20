import type { System } from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import { changedParts, checkProject, type CheckResult } from './check'
import type { Project, Screen } from './model'
import { applyAll, stage, type Operation } from './ops'
import { counterIds, largeProject, REGISTRY, starterProject } from './ops.fixture'
import { generate, random } from './random.fixture'

/**
 * The check of what a change touched (`CheckOptions.only`), which `applyAll` runs on a project the
 * checker accepted.
 *
 * - Over sequences a seeded generator makes on the starter project, the project each group makes
 *   is checked whole and in the group's scope (`changedParts`), and the two report the same
 *   faults in the same order. A refused group is checked too, since its faults are what the law
 *   is about.
 * - The changes whose faults land in a part the change did not touch are each checked by hand:
 *   a block that every screen placing it reads, an id taken from an untouched screen, a system,
 *   a palette or an asset removed while an untouched part names it.
 * - One `system.set` on a project of 50 screens applies within its budget.
 */

const ctx = { registry: REGISTRY }
const SEQUENCES = 400
const LENGTH = 5

const faultsOf = (result: CheckResult) => ('faults' in result ? result.faults : [])

/** The faults of a project checked whole and checked in the scope of its change from `before`. */
function bothWays(before: Project, after: Project) {
  return {
    whole: faultsOf(checkProject(after, REGISTRY)),
    scoped: faultsOf(checkProject(after, REGISTRY, { only: changedParts(before, after) })),
  }
}

/** The starter project, accepted by a whole check, as a project in Studio always is. */
function accepted(): Project {
  const project = starterProject()
  expect(faultsOf(checkProject(project, REGISTRY))).toEqual([])
  return project
}

describe('the scoped check', () => {
  it(
    `reports what the whole check reports, over generated sequences (${SEQUENCES} sequences)`,
    { timeout: 120_000 },
    () => {
      const start = accepted()
      const tally = { compared: 0, refused: 0 }
      for (let seed = 1; seed <= SEQUENCES; seed += 1) {
        const rand = random(seed)
        const make = counterIds(seed * 1000)
        let project = start
        for (let step = 0; step < LENGTH; step += 1) {
          const { label, ops } = generate(project, rand, REGISTRY, make)
          const staged = stage(project, ops, { ...ctx, newId: make })
          if (!staged.ok || staged.project === project) continue
          const { whole, scoped } = bothWays(project, staged.project)
          expect(scoped, `seed ${seed}, step ${step}: ${label} ${JSON.stringify(ops)}`).toEqual(
            whole,
          )
          tally.compared += 1
          if (whole.length > 0) tally.refused += 1
          else project = staged.project
        }
      }
      expect(tally.compared).toBeGreaterThan(SEQUENCES * 2)
      expect(tally.refused).toBeGreaterThan(0)
    },
  )

  it('reads a changed block again on every screen that places it', () => {
    const before = accepted()
    const block = before.blocks['blk_promo000']!
    const ops: Operation[] = [
      {
        type: 'block.set',
        id: block.id,
        root: { ...block.root, props: { label: 'Summer offer', size: 'enormous' } },
      },
    ]
    const staged = stage(before, ops, ctx)
    expect(staged.ok).toBe(true)
    if (!staged.ok) return
    const scope = changedParts(before, staged.project)
    expect(scope.screens).toEqual([])
    expect(scope.blocks).toEqual(['blk_promo000'])
    const { whole, scoped } = bothWays(before, staged.project)
    expect(whole.length).toBeGreaterThan(0)
    expect(whole.every((fault) => fault.file === 'blocks/promo-card.json')).toBe(true)
    expect(scoped).toEqual(whole)
  })

  it('finds an id a touched screen takes from a screen the change did not touch', () => {
    const before = accepted()
    const welcome = before.screens['scr_welcome0']!
    const settings = before.screens['scr_settings']!
    const taken = (settings.root as { id: string }).id
    const root = welcome.root as { children: unknown[] }
    const changed: Screen = {
      ...welcome,
      root: {
        ...welcome.root,
        children: [...root.children, { id: taken, component: 'Text', children: ['Twice'] }],
      } as Screen['root'],
    }
    const after = { ...before, screens: { ...before.screens, [welcome.id]: changed } }
    const { whole, scoped } = bothWays(before, after)
    expect(whole.some((fault) => fault.message.includes(taken))).toBe(true)
    expect(scoped).toEqual(whole)
  })

  it('finds a system, a palette and an asset removed while an untouched part names them', () => {
    const before = accepted()
    const { pastel: _system, ...systems } = before.systems
    const { neutral: _palette, ...palettes } = before.palettes
    const { ast_hero0000: _asset, ...assets } = before.assets
    const { ast_hero0000: _bytes, ...files } = before.files
    const after: Project = { ...before, systems, palettes, assets, files }
    const scope = changedParts(before, after)
    expect(scope.screens).toEqual([])
    expect(scope.systems).toEqual(['pastel'])
    const { whole, scoped } = bothWays(before, after)
    const said = whole.map((fault) => `${fault.file} ${fault.path}`)
    expect(said).toContain('screens/welcome-view.json $.theme.system')
    expect(said).toContain('systems/plain.json $.defaultPalette')
    expect(said).toContain('project.json $.main.palette')
    expect(whole.some((fault) => fault.message.includes('ast_hero0000'))).toBe(true)
    expect(scoped).toEqual(whole)
  })

  it('checks a whole project the checker has not accepted, so an unlawful part is not passed over', () => {
    const lawful = starterProject()
    // A mode no system may open in, as a hand-edited file could hold.
    const plain = { ...lawful.systems['plain']!, defaultMode: 'dusk' } as unknown as System
    const broken: Project = { ...lawful, systems: { ...lawful.systems, plain } }
    const result = applyAll(broken, [{ type: 'project.rename', name: 'Atlas' }], ctx)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.faults.map((fault) => fault.file)).toContain('systems/plain.json')
  })

  it('keeps the whole check’s answer for a project that applyAll made', () => {
    const before = accepted()
    const renamed = applyAll(before, [{ type: 'project.rename', name: 'Atlas' }], ctx)
    expect(renamed.ok).toBe(true)
    if (!renamed.ok) return
    const refused = applyAll(
      renamed.project,
      [{ type: 'system.set', name: 'plain', path: ['defaultPalette'], value: 'umber' }],
      ctx,
    )
    expect(refused.ok).toBe(false)
    if (refused.ok) return
    expect(refused.faults).toEqual(
      faultsOf(
        checkProject(
          {
            ...renamed.project,
            systems: {
              ...renamed.project.systems,
              plain: { ...renamed.project.systems['plain']!, defaultPalette: 'umber' },
            },
          },
          REGISTRY,
        ),
      ),
    )
  })
})

describe('the cost of a change', () => {
  it('applies one system.set to a project of 50 screens in under 5 ms', () => {
    const project = largeProject(50)
    expect(Object.keys(project.screens)).toHaveLength(50)
    const values = ['compact', 'comfortable', 'standard']
    const times: number[] = []
    for (let run = 0; run < 24; run += 1) {
      const op: Operation = {
        type: 'system.set',
        name: 'plain',
        path: ['axes', 'density'],
        value: values[run % values.length],
      }
      const started = performance.now()
      const result = applyAll(project, [op], ctx)
      times.push(performance.now() - started)
      expect(result.ok).toBe(true)
    }
    // The first runs warm the engine's compiled code; the median of the rest is the cost.
    const settled = times.slice(4).sort((a, b) => a - b)
    const median = settled[Math.floor(settled.length / 2)] as number
    expect(median, `${median.toFixed(2)} ms`).toBeLessThan(5)
  })
})

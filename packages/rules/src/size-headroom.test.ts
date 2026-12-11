import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  ceilingFor,
  HEADROOM_LEAST_BYTES,
  HEADROOM_SHARE,
  rebased,
  // @ts-expect-error a script module with no declarations, read as it runs
} from '../../../scripts/size/headroom.mjs'

/**
 * A size ceiling carries headroom above what its fixture measures
 * (`scripts/size/headroom.mjs`), and `pnpm size --rebase` writes the ceilings by that rule.
 * These hold the rule's arithmetic and the shape of the file it writes. The sizes themselves
 * are measured by `pnpm size`, which needs the packages' builds.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const budgets = JSON.parse(
  readFileSync(resolve(ROOT, 'scripts/size/budgets.json'), 'utf8'),
) as Record<string, { js: number; css: number }>

const ceiling = ceilingFor as (bytes: number) => number
const rebase = rebased as (
  budgets: Record<string, { js: number; css: number }>,
  measured: Record<string, { js: number; css: number }>,
) => Record<string, { js: number; css: number }>

describe('the headroom of a size ceiling', () => {
  it('leaves the stated share above a large size', () => {
    for (const bytes of [20_000, 69_600, 103_000, 250_000]) {
      const room = ceiling(bytes) * 1024 - bytes
      expect(room).toBeGreaterThanOrEqual(bytes * HEADROOM_SHARE)
      // Rounding to a whole kilobyte adds less than one more.
      expect(room).toBeLessThan(bytes * HEADROOM_SHARE + 1024)
    }
  })

  it('leaves the least room above a small size', () => {
    for (const bytes of [0, 300, 900, 6_800]) {
      const room = ceiling(bytes) * 1024 - bytes
      expect(room).toBeGreaterThanOrEqual(HEADROOM_LEAST_BYTES)
      expect(room).toBeLessThan(HEADROOM_LEAST_BYTES + 1024)
    }
  })

  it('refuses what is not a size', () => {
    expect(() => ceiling(-1)).toThrow(/not a size/)
    expect(() => ceiling(Number.NaN)).toThrow(/not a size/)
  })

  it('rebases the measured fixtures and keeps the rest, in the order of the file', () => {
    const before = { first: { js: 10, css: 1 }, second: { js: 50, css: 7 } }
    const after = rebase(before, { second: { js: 60_000, css: 7_000 } })
    expect(Object.keys(after)).toEqual(['first', 'second'])
    expect(after.first).toEqual({ js: 10, css: 1 })
    expect(after.second).toEqual({ js: ceiling(60_000), css: ceiling(7_000) })
  })

  it('holds every ceiling in the file as a whole number of kilobytes', () => {
    for (const [fixture, budget] of Object.entries(budgets)) {
      expect(Object.keys(budget), fixture).toEqual(['js', 'css'])
      expect(Number.isInteger(budget.js) && budget.js > 0, `${fixture} js`).toBe(true)
      expect(Number.isInteger(budget.css) && budget.css > 0, `${fixture} css`).toBe(true)
    }
  })
})

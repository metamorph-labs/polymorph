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
type Size = { js: number; css: number; requests: number }
type Budget = Size & {
  floor?: string
  incremental?: { js: number; css: number }
  reason?: string
}

const budgets = JSON.parse(
  readFileSync(resolve(ROOT, 'scripts/size/budgets.json'), 'utf8'),
) as Record<string, Budget>

const ceiling = ceilingFor as (bytes: number) => number
type Budgets = Record<string, Budget>
const rebase = rebased as (
  budgets: Budgets,
  measured: Record<string, Size>,
  options?: { reason?: string; named?: string[] },
) => { budgets: Budgets; rises: { fixture: string; kind: string }[]; faults: string[] }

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
    const before = {
      first: { js: 10, css: 1, requests: 1 },
      second: { js: 70, css: 9, requests: 2, reason: 'a table' },
    }
    const after = rebase(before, { second: { js: 60_000, css: 7_000, requests: 2 } })
    expect(after.faults).toEqual([])
    expect(after.rises).toEqual([])
    expect(Object.keys(after.budgets)).toEqual(['first', 'second'])
    expect(after.budgets.first).toEqual({ js: 10, css: 1, requests: 1 })
    // A ceiling that falls keeps the reason its last rise was given.
    expect(after.budgets.second).toEqual({
      js: ceiling(60_000),
      css: ceiling(7_000),
      requests: 2,
      reason: 'a table',
    })
  })

  it('refuses a rise with no reason, and writes nothing', () => {
    const before = { one: { js: 50, css: 7, requests: 2 } }
    const after = rebase(before, { one: { js: 52_000, css: 6_000, requests: 2 } })
    expect(after.faults).toHaveLength(1)
    expect(after.faults[0]).toMatch(/one js would rise from 50 to 53 kB.*--reason/)
    expect(after.budgets).toBe(before)
    expect(
      rebase(before, { one: { js: 52_000, css: 6_000, requests: 2 } }, { reason: '  ' }).faults,
    ).toHaveLength(1)
  })

  it('stores the reason of a rise on the fixture', () => {
    const before = { one: { js: 50, css: 7, requests: 2, reason: 'an older rise' } }
    const after = rebase(
      before,
      { one: { js: 52_000, css: 6_000, requests: 2 } },
      { reason: 'the swipe tray' },
    )
    expect(after.faults).toEqual([])
    expect(after.rises).toEqual([{ fixture: 'one', kind: 'js', from: 50, to: 53 }])
    expect(after.budgets.one).toEqual({
      js: 53,
      css: 7,
      requests: 2,
      reason: 'the swipe tray',
    })
  })

  it('refuses a rise of more than a tenth unless the fixture is named', () => {
    const before = { one: { js: 50, css: 7, requests: 2 } }
    const measured = { one: { js: 60_000, css: 6_000, requests: 2 } }
    const unnamed = rebase(before, measured, { reason: 'a new member' })
    expect(unnamed.faults[0]).toMatch(/more than 10%: name the fixture/)
    expect(unnamed.budgets).toBe(before)
    const named = rebase(before, measured, { reason: 'a new member', named: ['one'] })
    expect(named.faults).toEqual([])
    expect(named.budgets.one?.js).toBe(ceiling(60_000))
  })

  it('rebases request count and framework-relative ceilings', () => {
    const before = {
      floor: { js: 60, css: 1, requests: 1 },
      member: {
        js: 70,
        css: 8,
        requests: 2,
        floor: 'floor',
        incremental: { js: 10, css: 7 },
      },
    }
    const measured = {
      floor: { js: 58_000, css: 0, requests: 1 },
      member: { js: 66_000, css: 6_600, requests: 3 },
    }
    const after = rebase(before, measured, { reason: 'one deliberate chunk', named: ['member'] })
    expect(after.faults).toEqual([])
    expect(after.rises).toContainEqual({ fixture: 'member', kind: 'requests', from: 2, to: 3 })
    expect(after.budgets.member).toEqual({
      js: ceiling(66_000),
      css: ceiling(6_600),
      requests: 3,
      floor: 'floor',
      incremental: { js: ceiling(8_000), css: ceiling(6_600) },
      reason: 'one deliberate chunk',
    })
  })

  it('holds every ceiling in the file as a whole number of kilobytes', () => {
    for (const [fixture, budget] of Object.entries(budgets)) {
      expect(Object.keys(budget).slice(0, 3), fixture).toEqual(['js', 'css', 'requests'])
      expect(
        Object.keys(budget).filter(
          (key) => !['js', 'css', 'requests', 'floor', 'incremental', 'reason'].includes(key),
        ),
        fixture,
      ).toEqual([])
      expect(Number.isInteger(budget.js) && budget.js > 0, `${fixture} js`).toBe(true)
      expect(Number.isInteger(budget.css) && budget.css > 0, `${fixture} css`).toBe(true)
      expect(Number.isInteger(budget.requests) && budget.requests > 0, `${fixture} requests`).toBe(
        true,
      )
      expect(budget.floor === undefined, `${fixture} incremental pairing`).toBe(
        budget.incremental === undefined,
      )
      if (budget.floor !== undefined) {
        expect(budgets[budget.floor], `${fixture} floor`).toBeDefined()
        expect(
          Number.isInteger(budget.incremental?.js) && (budget.incremental?.js ?? 0) > 0,
          `${fixture} incremental js`,
        ).toBe(true)
        expect(
          Number.isInteger(budget.incremental?.css) && (budget.incremental?.css ?? 0) > 0,
          `${fixture} incremental css`,
        ).toBe(true)
      }
    }
  })
})

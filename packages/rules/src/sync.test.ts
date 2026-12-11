import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

// @ts-expect-error a script module with no declarations, read as it runs
import { advice, needsChangeset, STEPS } from '../../../scripts/sync/steps.mjs'

/**
 * `pnpm sync` runs every generator and says what is left for the author
 * (`scripts/sync.mjs`). These hold its list of steps to the scripts that exist and to the
 * generators AGENTS.md names, and its closing advice to the facts it is given.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const scripts = (
  JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>
  }
).scripts

interface Step {
  script: string
}
interface Owed {
  what: string
  why: string
}
const steps = STEPS as Step[]
const owedFor = advice as (facts: {
  changed: string[]
  placeholders: string[]
  card: { length: number; ceiling: number; warn: number } | null
  pending: string[]
}) => Owed[]
const nothing = { changed: [], placeholders: [], card: null, pending: [] }

describe('the steps of pnpm sync', () => {
  it('names a script that exists for every step', () => {
    for (const { script } of steps) expect(scripts[script], script).toBeDefined()
    expect(scripts.sync).toBe('node scripts/sync.mjs')
  })

  it('runs every generator AGENTS.md says writes a generated file', () => {
    const guide = readFileSync(resolve(ROOT, 'AGENTS.md'), 'utf8')
    const section = guide.slice(guide.indexOf('**Generated files are never hand-edited.**'))
    const named = [
      ...section.slice(0, section.indexOf('- **Other repositories')).matchAll(/`pnpm ([a-z:]+)`/g),
    ]
      .map((match) => match[1])
      .filter((script): script is string => script !== undefined && script !== 'sync')
    expect(named.length).toBeGreaterThan(5)
    for (const script of new Set(named)) {
      expect(
        steps.map((step) => step.script),
        script,
      ).toContain(script)
    }
  })

  it('writes the shells before the registry reads them, and the contracts after it', () => {
    const order = steps.map((step) => step.script)
    expect(order.indexOf('shells')).toBeLessThan(order.indexOf('registry'))
    expect(order.indexOf('registry')).toBeLessThan(order.indexOf('native:contracts'))
    expect(order.indexOf('native:contracts')).toBeLessThan(order.indexOf('emit:examples'))
    expect(order.at(-1)).toBe('agents')
  })
})

describe('what pnpm sync says is left', () => {
  it('says nothing for a tree with nothing owed', () => {
    expect(owedFor(nothing)).toEqual([])
    expect(owedFor({ ...nothing, changed: ['docs/rules.md', 'scripts/sync.mjs'] })).toEqual([])
  })

  it('asks for a changeset when a consumer can see the change and none is written', () => {
    const changed = [
      'packages/react-ui/src/data/List.tsx',
      'packages/react-ui/src/data/list.test.tsx',
    ]
    expect(owedFor({ ...nothing, changed }).map((owed) => owed.what)).toContain('a changeset')
    const withOne = [...changed, '.changeset/quiet-rows-swipe.md']
    expect(owedFor({ ...nothing, changed: withOne }).map((owed) => owed.what)).not.toContain(
      'a changeset',
    )
  })

  it('does not count a test, a states fixture or a generated file as a surface', () => {
    expect(needsChangeset('packages/react-ui/src/data/list.test.tsx')).toBe(false)
    expect(needsChangeset('packages/react-ui/src/data/List.states.tsx')).toBe(false)
    expect(needsChangeset('platforms/ios/Sources/PolymorphUI/Generated/Contracts.swift')).toBe(
      false,
    )
    expect(needsChangeset('platforms/ios/Sources/PolymorphUI/List.swift')).toBe(true)
    expect(needsChangeset('design/components/list.md')).toBe(true)
    expect(needsChangeset('apps/mail/src/screens/InboxPage.tsx')).toBe(false)
  })

  it('names the first placeholder a scaffold left', () => {
    const [owed] = owedFor({ ...nothing, placeholders: ['design/platforms/ios.json:40'] })
    expect(owed?.what).toBe('a decision in a wiring list or a map')
    expect(owed?.why).toContain('design/platforms/ios.json:40')
  })

  it('reports the card over its ceiling, and near it', () => {
    const over = owedFor({ ...nothing, card: { length: 48_100, ceiling: 48_000, warn: 500 } })
    expect(over[0]?.why).toContain('100 over 48000')
    const near = owedFor({ ...nothing, card: { length: 47_700, ceiling: 48_000, warn: 500 } })
    expect(near[0]?.what).toContain('soon')
    expect(owedFor({ ...nothing, card: { length: 46_000, ceiling: 48_000, warn: 500 } })).toEqual(
      [],
    )
  })

  it('lists a member a pending list holds', () => {
    const [owed] = owedFor({ ...nothing, pending: ['Board (iOS)'] })
    expect(owed?.why).toContain('Board (iOS)')
  })
})

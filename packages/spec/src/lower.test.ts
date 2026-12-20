import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { loadRegistry, type Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { ASSETS, BANNER, BLOCKS, TEAM } from '../fixtures/studio'
import { hasAdditions, lower, lowerScreen, LoweringError } from './lower'
import { SPEC_ID, type ScreenSpec, type SpecElement, type SpecValue } from './schema'
import { validateSpec } from './validate'

/**
 * Lowering: a screen with what a design project adds, as the plain spec every emitter and the
 * run-time walk read. The laws hold it to three promises. A spec with no addition is its own
 * lowering. A lowered spec holds no addition and is lawful when the spec was. And a host that
 * draws the lowered spec can find each element's lasting id and its place in the spec as written.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = loadRegistry(ROOT)

/** Every screen spec the repository holds: the support desk's, and each example app's. */
function repositorySpecs(): { file: string; spec: ScreenSpec }[] {
  const found: { file: string; spec: ScreenSpec }[] = []
  const directories = [
    'design/screens',
    ...readdirSync(resolve(ROOT, 'apps')).map((app) => `apps/${app}/screens`),
  ]
  for (const directory of directories) {
    let files: string[]
    try {
      files = readdirSync(resolve(ROOT, directory))
    } catch {
      continue
    }
    for (const file of files.filter((name) => name.endsWith('.json')).sort()) {
      const spec = JSON.parse(readFileSync(resolve(ROOT, directory, file), 'utf8')) as {
        spec?: unknown
      }
      if (spec.spec === SPEC_ID)
        found.push({ file: `${directory}/${file}`, spec: spec as ScreenSpec })
    }
  }
  return found
}

const SPECS = repositorySpecs()

/** A seeded random number generator (mulberry32), so a law over random cases repeats exactly. */
function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A copy of a value with a fresh lasting id on every element, drawn from `random`. */
function withIds(value: SpecValue, random: () => number): SpecValue {
  if (Array.isArray(value)) return value.map((item) => withIds(item, random))
  if (typeof value !== 'object' || value === null) return value
  const record = value as unknown as Record<string, SpecValue>
  const copy: Record<string, SpecValue> = {}
  if (typeof record['component'] === 'string') {
    copy['id'] = `n_${Math.floor(random() * 36 ** 8)
      .toString(36)
      .padStart(8, '0')}`
  }
  for (const [key, field] of Object.entries(record)) copy[key] = withIds(field, random)
  return copy as unknown as SpecValue
}

/** Every key an object anywhere in a value has. */
function keysIn(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((item) => keysIn(item, found))
  else if (typeof value === 'object' && value !== null) {
    for (const [key, field] of Object.entries(value)) {
      found.add(key)
      keysIn(field, found)
    }
  }
  return found
}

/** The value at a path the check writes (`$.root.children[0].props.title`). */
function at(document: unknown, path: string): unknown {
  let current = document
  for (const step of path.slice(1).matchAll(/\.([^.[]+)|\[(\d+)\]/g)) {
    if (current === null || typeof current !== 'object') return undefined
    const record = current as Record<string, unknown>
    if (step[2] !== undefined) current = (current as unknown[])[Number(step[2])]
    else {
      const key = step[1] as string
      current = key in record ? record[key] : (record['$object'] as Record<string, unknown>)?.[key]
    }
  }
  return current
}

describe('a spec with no addition', () => {
  it('finds the repository’s specs', () => {
    expect(SPECS.length).toBeGreaterThan(10)
  })

  for (const { file, spec } of SPECS) {
    it(`${file} is its own lowering`, () => {
      expect(hasAdditions(spec)).toBe(false)
      const lowered = lower(spec)
      expect(lowered.spec).toBe(spec)
      expect(lowered.faults).toEqual([])
      expect(lowerScreen(spec)).toBe(spec)
      // Each element is at its own path, and has no id to map.
      for (const [path, written] of lowered.paths) expect(written).toBe(path)
      expect(lowered.ids.size).toBe(0)
    })
  }

  it('gives a path its own place back', () => {
    const lowered = lower(SPECS[0]?.spec as ScreenSpec)
    expect(lowered.written('$.root.children[0].props.title')).toBe('$.root.children[0].props.title')
  })
})

describe('ids', () => {
  it('change nothing: a spec with an id on every element lowers to the spec without them', () => {
    const random = seeded(20)
    for (const { file, spec } of SPECS) {
      const root = withIds(spec.root, random) as SpecElement
      const identified: ScreenSpec = { ...spec, id: 'scr_abcdefgh', root }
      expect(hasAdditions(identified), file).toBe(true)
      const lowered = lower(identified)
      expect(lowered.spec, file).toEqual(spec)
      // The key order of every object is kept, so the lowered document reads as the written one.
      expect(JSON.stringify(lowered.spec), file).toBe(JSON.stringify(spec))
      // Every id is kept in the side map, at the element's path.
      for (const [path, id] of lowered.ids) {
        expect((at(identified, path) as SpecElement).id, `${file} ${path}`).toBe(id)
      }
      expect(lowered.ids.size, file).toBe(
        JSON.stringify(root).match(/"id":"n_[a-z0-9]{8}"/g)?.length ?? 0,
      )
    }
  })
})

describe('a screen a design project wrote', () => {
  it('is lawful as written', () => {
    expect(validateSpec(registry, TEAM).faults).toEqual([])
  })

  it('lowers to a lawful spec with no addition left', () => {
    const lowered = lowerScreen(TEAM, { blocks: BLOCKS, assets: ASSETS })
    const keys = keysIn(lowered)
    for (const addition of ['id', 'theme', 'states', '$block', '$asset']) {
      expect(keys.has(addition), addition).toBe(false)
    }
    expect(validateSpec(registry, lowered).faults).toEqual([])
  })

  it('inlines the block, writes the asset and draws each state’s parts inside a `$when`', () => {
    const lowered = lowerScreen(TEAM, { blocks: BLOCKS, assets: ASSETS })
    expect(lowered.inputs.at(-1)).toEqual({
      name: 'screenState',
      type: "'loaded' | 'empty'",
      doc: 'The state the screen is drawn in.',
    })
    expect(lowered.root.children).toEqual([
      { component: 'Heading', children: ['Team'] },
      {
        component: 'Alert',
        props: { title: 'Welcome' },
        children: [{ component: 'Text', children: ['Say hello to the team.'] }],
      },
      {
        component: 'Image',
        props: { src: 'assets/images/logo.svg', alt: 'The team’s logo' },
      },
      {
        $when: 'screenState',
        cases: {
          loaded: {
            $each: 'members',
            as: 'member',
            key: 'id',
            element: { component: 'Text', children: [{ $: 'member.name' }] },
          },
        },
      },
      {
        $when: 'screenState',
        cases: {
          empty: {
            component: 'EmptyState',
            props: {
              title: 'No one yet',
              action: {
                component: 'Button',
                props: { label: 'Invite', onClick: { $: 'onInvite' } },
              },
            },
          },
        },
      },
    ])
  })

  it('draws one state: what other states show is left out, and no input is added', () => {
    const empty = lower(TEAM, { blocks: BLOCKS, assets: ASSETS, state: 'st_empty001' })
    expect(empty.faults).toEqual([])
    expect(empty.spec.inputs.map((input) => input.name)).toEqual(['members', 'onInvite'])
    expect(empty.data).toEqual({ members: [] })
    expect(
      (empty.spec.root.children ?? []).map((child) => (child as SpecElement).component),
    ).toEqual(['Heading', 'Alert', 'Image', 'EmptyState'])
    expect(validateSpec(registry, empty.spec).faults).toEqual([])

    const loaded = lower(TEAM, { blocks: BLOCKS, assets: ASSETS, state: 'st_loaded01' })
    expect(loaded.data).toEqual({ members: [{ id: 'm1', name: 'Ada Okafor' }] })
    expect(loaded.spec.root.children?.[3]).toEqual({
      $each: 'members',
      as: 'member',
      key: 'id',
      element: { component: 'Text', children: [{ $: 'member.name' }] },
    })
    expect(loaded.spec.root.children).toHaveLength(4)
  })

  it('keeps each place with `null` when asked, so every path outside a block is as written', () => {
    const lowered = lower(TEAM, {
      blocks: BLOCKS,
      assets: ASSETS,
      state: 'st_loaded01',
      keepPlaces: true,
    })
    expect(lowered.spec.root.children).toHaveLength(5)
    expect(lowered.spec.root.children?.[4]).toBeNull()
    for (const [path, written] of lowered.paths) {
      if (!path.startsWith('$.root.children[1]')) expect(written).toBe(path)
    }
  })

  it('keeps every lasting id by the path the element is drawn at', () => {
    const lowered = lower(TEAM, { blocks: BLOCKS, assets: ASSETS })
    expect(Object.fromEntries(lowered.ids)).toEqual({
      '$.root': 'n_root0001',
      '$.root.children[0]': 'n_head0001',
      '$.root.children[1]': 'n_place001/n_bann0001',
      '$.root.children[1].children[0]': 'n_place001/n_bant0001',
      '$.root.children[2]': 'n_logo0001',
      '$.root.children[3].cases.loaded.element': 'n_each0001',
      '$.root.children[4].cases.empty': 'n_empty001',
      '$.root.children[4].cases.empty.props.action': 'n_invite01',
    })
  })

  it('names a placement with no id by its block and its order among that block’s placements', () => {
    const placed: ScreenSpec = {
      ...TEAM,
      root: {
        component: 'Stack',
        children: [
          { $block: BANNER.id },
          { $block: BANNER.id, id: 'n_named001' },
          { $block: BANNER.id },
        ],
      },
    }
    const ids = [...lower(placed, { blocks: BLOCKS }).ids.entries()].filter(([path]) =>
      /^\$\.root\.children\[\d\]$/.test(path),
    )
    expect(ids).toEqual([
      ['$.root.children[0]', 'blk_banner01#1/n_bann0001'],
      ['$.root.children[1]', 'n_named001/n_bann0001'],
      ['$.root.children[2]', 'blk_banner01#2/n_bann0001'],
    ])
  })

  it('gives a path in the lowered spec its place in the spec as written', () => {
    const lowered = lower(TEAM, { blocks: BLOCKS, assets: ASSETS })
    // Inside a `$when` the lowering wrote, the element is where the spec has it.
    expect(lowered.written('$.root.children[4].cases.empty.props.title')).toBe(
      '$.root.children[4].props.title',
    )
    expect(lowered.written('$.root.children[3].cases.loaded.element.children[0]')).toBe(
      '$.root.children[3].element.children[0]',
    )
    // Inside a placed block, the place is the placement.
    expect(lowered.written('$.root.children[1].children[0].props.tone')).toBe('$.root.children[1]')
    // A state left out moves the elements after it, and they are found where they were written.
    const empty = lower(TEAM, { blocks: BLOCKS, assets: ASSETS, state: 'st_empty001' })
    expect(empty.written('$.root.children[3].props.title')).toBe('$.root.children[4].props.title')
  })

  it('places a block inside a block, and names its elements by both placements', () => {
    const outer = {
      id: 'blk_outer001',
      root: {
        id: 'n_outer001',
        component: 'Card',
        props: { title: 'Outer' },
        children: [{ $block: BANNER.id, id: 'n_inner001' }],
      },
    }
    const spec: ScreenSpec = {
      ...TEAM,
      root: { component: 'Stack', children: [{ $block: outer.id, id: 'n_place002' }] },
    }
    const lowered = lower(spec, { blocks: { ...BLOCKS, [outer.id]: outer } })
    expect(lowered.faults).toEqual([])
    expect(lowered.ids.get('$.root.children[0]')).toBe('n_place002/n_outer001')
    expect(lowered.ids.get('$.root.children[0].children[0].children[0]')).toBe(
      'n_place002/n_inner001/n_bant0001',
    )
    expect(lowered.written('$.root.children[0].children[0].children[0]')).toBe('$.root.children[0]')
  })
})

describe('what cannot be lowered', () => {
  it('is a fault at its place, and the part is left out', () => {
    const lowered = lower(TEAM, { state: 'st_missing1' })
    expect(lowered.faults).toEqual([
      {
        path: '$',
        message:
          'the screen declares no state `st_missing1` — its states are `st_loaded01`, `st_empty001`',
      },
      {
        path: '$.root.children[1]',
        message: 'the design project holds no block `blk_banner01` — place a block it holds',
      },
      {
        path: '$.root.children[2].props.src',
        message: 'the design project holds no asset `ast_logo0001` — name an asset it holds',
      },
    ])
    expect(lowered.spec.root.children?.[1]).toEqual({
      component: 'Image',
      props: { alt: 'The team’s logo' },
    })
  })

  it('throws from `lowerScreen`, with the faults', () => {
    expect(() => lowerScreen(TEAM)).toThrow(LoweringError)
    try {
      lowerScreen(TEAM, { blocks: BLOCKS })
    } catch (error) {
      expect((error as LoweringError).faults.map((fault) => fault.path)).toEqual([
        '$.root.children[2].props.src',
      ])
    }
  })

  it('refuses a block placed inside itself', () => {
    const looped = {
      id: 'blk_looped01',
      root: { component: 'Stack', children: [{ $block: 'blk_looped01' }] },
    }
    const spec: ScreenSpec = {
      ...TEAM,
      root: { component: 'Stack', children: [{ $block: looped.id }] },
    }
    expect(lower(spec, { blocks: { [looped.id]: looped } }).faults).toEqual([
      {
        path: '$.root.children[0]',
        message:
          'the block `blk_looped01` is placed inside itself — a block cannot hold its own placement',
      },
    ])
  })
})

describe('a document that is not whole', () => {
  it('lowers as far as it is one, and never throws', () => {
    const random = seeded(7)
    const text = JSON.stringify(TEAM)
    for (let run = 0; run < 200; run += 1) {
      const cut = Math.floor(random() * text.length)
      // A document a stream has reached part of: every object closed where it was cut.
      const partial = JSON.parse(closed(text.slice(0, cut))) as ScreenSpec
      expect(() =>
        lower(partial, { blocks: BLOCKS, assets: ASSETS, keepPlaces: true }),
      ).not.toThrow()
    }
  })
})

/** A JSON text cut short, closed so it parses: an open string, key or value is dropped. */
function closed(text: string): string {
  let body = text
  for (;;) {
    const stack: string[] = []
    let inString = false
    for (let index = 0; index < body.length; index += 1) {
      const char = body[index]
      if (inString) {
        if (char === '\\') index += 1
        else if (char === '"') inString = false
      } else if (char === '"') inString = true
      else if (char === '{' || char === '[') stack.push(char === '{' ? '}' : ']')
      else if (char === '}' || char === ']') stack.pop()
    }
    const candidate = `${body}${inString ? '"' : ''}${stack.reverse().join('')}`
    try {
      JSON.parse(candidate)
      return candidate
    } catch {
      if (body.length === 0) return '{}'
      body = body.slice(0, -1)
    }
  }
}

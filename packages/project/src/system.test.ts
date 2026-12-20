import { describe, expect, it } from 'vitest'

import type { Project } from './model'
import { applyAll, type Built } from './ops'
import {
  duplicatePalette,
  duplicateSystem,
  readability,
  removeMemberException,
  setAxis,
  setMemberException,
  setOverride,
  setPin,
  tokenTable,
} from './system'
import { canonical, deepFreeze, REGISTRY, starterProject } from './ops.fixture'

/**
 * The system core: the token table of a pairing and where each value comes from, the operations
 * on a system and a palette, and the readability verdict with the fields behind each fault.
 */

const ctx = { registry: REGISTRY }
const start = deepFreeze(starterProject())
const PLAIN = { system: 'plain', palette: 'neutral' }

function applied(project: Project, built: Built): Project {
  if (!built.ok) throw new Error(JSON.stringify(built.faults))
  const result = applyAll(project, built.ops, ctx)
  if (!result.ok) throw new Error(JSON.stringify(result.faults))
  return result.project
}

const row = (project: Project, mode: 'light' | 'dark', name: string) => {
  const table = tokenTable(project, PLAIN, REGISTRY)
  if (!table.ok) throw new Error(JSON.stringify(table.faults))
  return table.table[mode].find((candidate) => candidate.name === name)
}

describe('the token table', () => {
  it('holds every custom property the registry lists, and no other, for each pairing', () => {
    const known = [...REGISTRY.theme.customProperties].sort()
    for (const system of Object.keys(start.systems)) {
      for (const palette of Object.keys(start.palettes)) {
        const table = tokenTable(start, { system, palette }, REGISTRY)
        if (!table.ok) throw new Error(JSON.stringify(table.faults))
        for (const mode of ['light', 'dark'] as const) {
          expect(
            table.table[mode].map((token) => token.name),
            `${system}/${palette} ${mode}`,
          ).toEqual(known)
        }
      }
    }
  })

  it('names each token’s family and marks a derived value', () => {
    expect(row(start, 'light', '--pm-bg-app')).toEqual({
      name: '--pm-bg-app',
      value: '#ffffff',
      family: 'background',
      source: 'derived',
    })
    expect(row(start, 'light', '--pm-radius-md')).toMatchObject({ family: 'radius', value: '8px' })
    expect(row(start, 'light', '--pm-text-md-size')).toMatchObject({ family: 'type' })
    expect(row(start, 'light', '--pm-text-primary')).toMatchObject({ family: 'text' })
    expect(row(start, 'light', '--pm-space-3')).toMatchObject({ family: 'space' })
  })

  it('marks an override and a pin, in the mode the pin is for', () => {
    const next = applied(start, setOverride(start, 'plain', ['radius', 'md'], 6))
    expect(row(next, 'light', '--pm-radius-md')).toMatchObject({ value: '6px', source: 'override' })
    expect(row(next, 'light', '--pm-radius-sm')).toMatchObject({ source: 'derived' })
    const pinned = applied(start, setPin(start, 'neutral', 'light', 'bg.app', '#fbf8f1'))
    expect(row(pinned, 'light', '--pm-bg-app')).toMatchObject({ value: '#fbf8f1', source: 'pin' })
    expect(row(pinned, 'dark', '--pm-bg-app')).toMatchObject({ source: 'derived' })
  })

  it('refuses a pairing the project does not hold', () => {
    expect(tokenTable(start, { system: 'press', palette: 'teal' }, REGISTRY)).toEqual({
      ok: false,
      faults: [
        { path: 'pairing.system', message: 'the project has no system `press`' },
        { path: 'pairing.palette', message: 'the project has no palette `teal`' },
      ],
    })
  })
})

describe('the operations on a system and a palette', () => {
  it('remove an override without leaving an empty object', () => {
    const set = applied(start, setOverride(start, 'plain', ['radius', 'md'], 6))
    const removed = setOverride(set, 'plain', ['radius', 'md'])
    expect(removed).toEqual({
      ok: true,
      ops: [{ type: 'system.set', name: 'plain', path: ['overrides'] }],
    })
    expect(canonical(applied(set, removed))).toBe(canonical(start))
  })

  it('set an axis', () => {
    const next = applied(start, setAxis(start, 'plain', 'density', 'compact'))
    expect(next.systems['plain']?.axes.density).toBe('compact')
  })

  it('give a member its own step, replace it, and take it away again', () => {
    const exception = {
      component: 'Card',
      family: 'radius' as const,
      class: 'surface' as const,
      step: 'lg' as const,
      because: 'Cards sit on photographs and need a softer corner.',
    }
    const once = applied(start, setMemberException(start, 'plain', exception, REGISTRY))
    expect(once.systems['plain']?.overrides?.exceptions).toEqual([
      { ...exception, component: 'card' },
    ])
    const twice = applied(
      once,
      setMemberException(once, 'plain', { ...exception, step: 'sm' }, REGISTRY),
    )
    expect(twice.systems['plain']?.overrides?.exceptions).toEqual([
      { ...exception, component: 'card', step: 'sm' },
    ])
    const gone = applied(twice, removeMemberException(twice, 'plain', exception))
    expect(canonical(gone)).toBe(canonical(start))
    expect(removeMemberException(start, 'plain', exception)).toEqual({ ok: true, ops: [] })
  })

  it('refuse an exception on a class the member does not read, and on no member', () => {
    const badge = {
      component: 'Badge',
      family: 'inset' as const,
      class: 'pane' as const,
      step: 3,
      because: 'Badges need more room on this product.',
    }
    const built = setMemberException(start, 'plain', badge, REGISTRY)
    expect(built.ok).toBe(false)
    expect(!built.ok && built.faults[0]?.path).toBe('exception')
    expect(setMemberException(start, 'plain', { ...badge, component: 'nobody' }, REGISTRY).ok).toBe(
      false,
    )
    expect(setMemberException(start, 'nowhere', badge, REGISTRY)).toEqual({
      ok: false,
      faults: [{ path: 'system', message: 'the project has no system `nowhere`' }],
    })
  })

  it('name the document the project does not hold', () => {
    const none = (document: 'system' | 'palette', name: string) => ({
      ok: false,
      faults: [{ path: document, message: `the project has no ${document} \`${name}\`` }],
    })
    expect(setOverride(start, 'press', ['radius', 'md'], 6)).toEqual(none('system', 'press'))
    expect(setAxis(start, 'press', 'density', 'compact')).toEqual(none('system', 'press'))
    expect(
      removeMemberException(start, 'press', {
        component: 'Card',
        family: 'radius',
        class: 'surface',
      }),
    ).toEqual(none('system', 'press'))
    expect(duplicatePalette(start, 'ocean')).toEqual(none('palette', 'ocean'))
  })

  it('take one member exception away and keep the others', () => {
    const card = {
      component: 'Card',
      family: 'radius' as const,
      class: 'surface' as const,
      step: 'lg' as const,
      because: 'Cards sit on photographs and need a softer corner.',
    }
    const button = {
      ...card,
      component: 'Button',
      class: 'control' as const,
      step: 'pill' as const,
    }
    const both = applied(
      applied(start, setMemberException(start, 'plain', card, REGISTRY)),
      setMemberException(
        applied(start, setMemberException(start, 'plain', card, REGISTRY)),
        'plain',
        button,
        REGISTRY,
      ),
    )
    const left = applied(both, removeMemberException(both, 'plain', card))
    expect(left.systems['plain']?.overrides?.exceptions).toEqual([
      { ...button, component: 'button' },
    ])
  })

  it('copy a system and a palette under free names', () => {
    const one = applied(start, duplicateSystem(start, 'plain'))
    const two = applied(one, duplicateSystem(one, 'plain'))
    expect(Object.keys(two.systems)).toEqual(['plain', 'pastel', 'plain-copy', 'plain-copy-2'])
    const palette = applied(start, duplicatePalette(start, 'azure', 'brand'))
    expect(palette.palettes['brand']).toEqual({ ...start.palettes['azure'], name: 'brand' })
    expect(duplicateSystem(start, 'press')).toEqual({
      ok: false,
      faults: [{ path: 'system', message: 'the project has no system `press`' }],
    })
    expect(setPin(start, 'teal', 'light', 'bg.app', '#ffffff').ok).toBe(false)
  })
})

describe('the readability verdict', () => {
  it('passes the house pairings, having measured every pairing in both modes', () => {
    const verdict = readability(start, PLAIN, REGISTRY)
    expect(verdict.lawful).toBe(true)
    expect(verdict.checked).toBeGreaterThan(100)
    expect(readability(start, { system: 'pastel', palette: 'amethyst' }, REGISTRY).lawful).toBe(
      true,
    )
  })

  it('names the pin behind a contrast fault', () => {
    const next = applied(start, setPin(start, 'neutral', 'light', 'text.primary', '#f4f4f4'))
    const verdict = readability(next, PLAIN, REGISTRY)
    expect(verdict.lawful).toBe(false)
    const fault = verdict.faults.find((candidate) =>
      candidate.message.includes('text.primary on bg.app'),
    )
    expect(fault).toMatchObject({ kind: 'contrast', mode: 'light' })
    expect(fault?.controls).toContainEqual({
      document: 'palette',
      name: 'neutral',
      path: ['pins', 'light', 'text.primary'],
    })
    expect(fault?.controls).toContainEqual({
      document: 'palette',
      name: 'neutral',
      path: ['neutralHue'],
    })
    expect(fault?.controls).toContainEqual({
      document: 'system',
      name: 'plain',
      path: ['axes', 'contrastTemperament'],
    })
  })

  it('names the schema field and the exception behind a fault in a document written outside', () => {
    const plain = start.systems['plain']
    const outside: Project = {
      ...start,
      systems: {
        ...start.systems,
        plain: {
          ...plain!,
          overrides: {
            radius: { sm: 20, md: 4 },
            exceptions: [
              {
                component: 'nobody',
                family: 'radius',
                class: 'control',
                step: 'pill',
                because: 'A test of the law.',
              },
            ],
          },
        },
      },
    }
    const verdict = readability(outside, PLAIN, REGISTRY)
    expect(verdict.faults.map((fault) => [fault.kind, fault.controls])).toEqual(
      expect.arrayContaining([
        ['schema', [{ document: 'system', name: 'plain', path: ['overrides', 'radius'] }]],
        [
          'exception',
          [{ document: 'system', name: 'plain', path: ['overrides', 'exceptions', 0] }],
        ],
      ]),
    )
  })

  it('names the axes and the palette when a document written outside does not resolve', () => {
    const plain = start.systems['plain']!
    const outside: Project = {
      ...start,
      systems: {
        ...start.systems,
        plain: { ...plain, axes: { ...plain.axes, geometry: 'blobby' as never } },
      },
    }
    const verdict = readability(outside, PLAIN, REGISTRY)
    expect(verdict.lawful).toBe(false)
    expect(verdict.checked).toBe(0)
    expect(verdict.faults).toEqual([
      {
        kind: 'resolve',
        message: expect.any(String),
        controls: [
          { document: 'system', name: 'plain', path: ['axes'] },
          { document: 'palette', name: 'neutral', path: [] },
        ],
      },
    ])
  })

  it('names the palette field the palette’s schema refuses', () => {
    const outside: Project = {
      ...start,
      palettes: { ...start.palettes, neutral: { ...start.palettes['neutral']!, gradientHue: 900 } },
    }
    const verdict = readability(outside, PLAIN, REGISTRY)
    expect(verdict.faults.filter((fault) => fault.kind === 'schema')).toEqual([
      {
        kind: 'schema',
        message: expect.stringMatching(/^gradientHue: /),
        controls: [{ document: 'palette', name: 'neutral', path: ['gradientHue'] }],
      },
    ])
  })

  it('measures the text on a glass pane over both extremes, on a glass system', () => {
    const solid = readability(start, PLAIN, REGISTRY)
    const glass = applied(start, setAxis(start, 'plain', 'depth', 'glass'))
    const verdict = readability(glass, PLAIN, REGISTRY)
    expect(verdict.checked).toBeGreaterThan(solid.checked)
    expect(verdict.faults.filter((fault) => fault.kind !== 'glass')).toEqual([])
  })

  it('finds no coherence fault at either end of the shadow throw, on any depth', () => {
    // The coherence rules read tokens the axes derive. The one override that reaches them, the
    // shadow throw, scales every layer by a factor the schema holds within 0.5–1.75, which
    // neither turns a shadow on or off nor blurs a hard one.
    for (const depth of ['flat', 'borders', 'outlined', 'elevated', 'glass']) {
      for (const amount of [0.5, 1.75]) {
        const deep = applied(start, setAxis(start, 'plain', 'depth', depth))
        const thrown = applied(deep, setOverride(deep, 'plain', ['shadow', 'throw'], amount))
        const verdict = readability(thrown, PLAIN, REGISTRY)
        expect(
          verdict.faults.filter((fault) => fault.kind === 'coherence'),
          `${depth} at ${amount}`,
        ).toEqual([])
      }
    }
  })

  it('refuses a pairing the project does not hold', () => {
    expect(readability(start, { system: 'press', palette: 'neutral' }, REGISTRY)).toEqual({
      lawful: false,
      checked: 0,
      faults: [{ kind: 'resolve', message: 'the project has no system `press`', controls: [] }],
    })
  })
})

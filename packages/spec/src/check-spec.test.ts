import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { readNativePackage } from './native-package'
import { checkSpec, emitCheckedScreen, validateSpec } from './lawful'
import { SPEC_ID, type ScreenSpec, type SpecElement } from './schema'

/**
 * A spec the check accepts emits.
 *
 * `checkSpec` is what `validate` and `render_screen` run on a spec: the
 * format's check, and then the red rules over the screen the spec emits. The
 * law is held over every spec this repository keeps, for every target it is
 * emitted for, and over specs written to pass the format's check and break a
 * rule only the emitted file shows. The second half holds the faults the
 * format's check finds in a binding's type and in a Card's surface.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)
const native = { ios: readNativePackage(ROOT, 'ios'), android: readNativePackage(ROOT, 'android') }
const WEB = ['react', 'vue', 'svelte', 'solid', 'angular'] as const

/** Every screen spec the repository tracks, the eval's recorded results aside. */
const SPECS = execFileSync(
  'git',
  ['grep', '-l', '"spec": *"polymorph-screen/1"', '--', '*.json', ':!eval/results'],
  { cwd: ROOT, encoding: 'utf8' },
)
  .split('\n')
  .filter((path) => path !== '')
  .map((path) => ({
    path,
    spec: JSON.parse(readFileSync(resolve(ROOT, path), 'utf8')) as ScreenSpec,
  }))
  .filter(({ spec }) => spec.spec === SPEC_ID)
  .map((entry) => ({ ...entry, blocks: projectBlocks(entry.path) }))

/**
 * The blocks of the design project a screen is kept in, by id: a screen in `<project>/screens/`
 * beside a `project.json` may place them, and is emitted with them, as Studio emits it. A spec
 * kept anywhere else has none.
 */
function projectBlocks(path: string): Record<string, { root: SpecElement }> | undefined {
  const folder = /^(.*)\/screens\/[^/]+\.json$/.exec(path)?.[1]
  if (folder === undefined || !existsSync(resolve(ROOT, folder, 'project.json'))) return undefined
  const dir = resolve(ROOT, folder, 'blocks')
  if (!existsSync(dir)) return {}
  const blocks: Record<string, { root: SpecElement }> = {}
  for (const name of readdirSync(dir).filter((file) => file.endsWith('.json'))) {
    const block = JSON.parse(readFileSync(resolve(dir, name), 'utf8')) as {
      id: string
      root: SpecElement
    }
    blocks[block.id] = block
  }
  return blocks
}

/** Each target a spec is emitted for: its native platform, or every web framework. */
function targets(spec: ScreenSpec) {
  if (spec.platform === 'ios' || spec.platform === 'android') {
    return [
      {
        name: spec.platform,
        check: { native: native[spec.platform] },
        emit: { native: native[spec.platform] },
      },
    ]
  }
  return WEB.map((framework) => ({
    name: framework,
    check: { framework },
    emit: { framework, registry },
  }))
}

/** Whether the emitter writes the screen and the red rules accept it. */
async function emits(spec: ScreenSpec, options: Parameters<typeof emitCheckedScreen>[1]) {
  const emitted = await emitCheckedScreen(spec, options)
  return emitted.fatal === null && emitted.violations.length === 0
}

const probe = (children: SpecElement[], change: Partial<ScreenSpec> = {}): ScreenSpec => ({
  spec: SPEC_ID,
  name: 'Probe',
  purpose: 'A probe.',
  inputs: [{ name: 'onSave', type: '() => void' }],
  root: { component: 'Stack', props: { gap: 4 }, children },
  ...change,
})

describe('a spec the check accepts emits', () => {
  it('reads every spec the repository keeps', () => {
    expect(SPECS.length).toBeGreaterThan(0)
  })

  // One test for each spec, on every target it is emitted for: the check
  // accepts it exactly when the emitter writes it and the red rules accept
  // what was written.
  for (const { path, spec, blocks } of SPECS) {
    it(`for ${path}`, async () => {
      const broken: string[] = []
      for (const target of targets(spec)) {
        const checked = await checkSpec(registry, spec, target.check)
        const format = validateSpec(registry, spec, target.check).ok
        const emitted =
          format &&
          (await emits(spec, blocks === undefined ? target.emit : { ...target.emit, blocks }))
        if (checked.ok !== emitted) {
          broken.push(`${target.name}: check ${checked.ok}, emit ${emitted}`)
        }
      }
      expect(broken).toEqual([])
    }, 60_000)
  }

  it('refuses on every web target a page with two openers, at the second', async () => {
    const opener = probe([
      { component: 'PageHeader', props: { title: 'Probe' } },
      { component: 'Hero', props: { title: 'Probe' } },
    ])
    for (const framework of WEB) {
      expect(validateSpec(registry, opener, { framework }).ok).toBe(true)
      const { ok, faults } = await checkSpec(registry, opener, { framework })
      expect(ok).toBe(false)
      expect(faults.map(({ path }) => path)).toEqual(['$.root.children[1]'])
      expect(faults[0]?.message).toContain('polymorph/one-opener')
      expect(await emits(opener, { framework, registry })).toBe(false)
    }
  })

  it('refuses a colour written as a label, at the prop that holds it', async () => {
    const coloured = probe([
      { component: 'Button', props: { label: 'rgb(0, 0, 0)', onClick: { $: 'onSave' } } },
    ])
    for (const framework of ['react', 'vue', 'svelte', 'solid'] as const) {
      expect(validateSpec(registry, coloured, { framework }).ok).toBe(true)
      const { ok, faults } = await checkSpec(registry, coloured, { framework })
      expect(ok).toBe(false)
      expect(faults.map(({ path }) => path)).toEqual(['$.root.children[0].props.label'])
      expect(faults[0]?.message).toContain('polymorph/no-raw-styles')
    }
    // An Angular template's attribute is placed at its element.
    const angular = await checkSpec(registry, coloured, { framework: 'angular' })
    expect(angular.faults.map(({ path }) => path)).toEqual(['$.root.children[0]'])
  })
})

describe('a binding the prop cannot take', () => {
  const typed = (type: string, child: SpecElement): ScreenSpec =>
    probe([child], {
      inputs: [
        { name: 'value', type },
        { name: 'onSave', type: '() => void' },
      ],
    })

  const messages = (spec: ScreenSpec) =>
    validateSpec(registry, spec).faults.map(({ path, message }) => `${path} ${message}`)

  it('is a fault when the input’s type is not one the prop holds', () => {
    expect(
      messages(
        typed('number', { component: 'Text', props: { tone: { $: 'value' } }, children: ['x'] }),
      ),
    ).toEqual([
      '$.root.children[0].props.tone `Text` prop `tone` wants `"primary" | "secondary"`, and `value` is `number`, which it does not take — give `value` the prop\'s type, or bind an input that has it',
    ])
    expect(
      messages(
        typed('"info" | "loud"', {
          component: 'Badge',
          props: { tone: { $: 'value' } },
          children: ['x'],
        }),
      ),
    ).toHaveLength(1)
  })

  it('is no fault when the input’s type is one the prop holds', () => {
    expect(
      messages(
        typed('"primary" | "secondary"', {
          component: 'Text',
          props: { tone: { $: 'value' } },
          children: ['x'],
        }),
      ),
    ).toEqual([])
    expect(
      messages(
        typed('boolean', {
          component: 'Button',
          props: { label: 'Go', disabled: { $: 'value' }, onClick: { $: 'onSave' } },
        }),
      ),
    ).toEqual([])
    expect(messages(typed('string', { component: 'Text', children: [{ $: 'value' }] }))).toEqual([])
  })

  it('is a fault when data is bound to an event, or an action to data', () => {
    const [event] = messages(
      typed('string', { component: 'Button', props: { label: 'Go', onClick: { $: 'value' } } }),
    )
    expect(event).toMatch(
      /^\$\.root\.children\[0\]\.props\.onClick `Button` prop `onClick` is an event, and `value` is `string`, not a function/,
    )
    const [data] = messages(
      typed('string', {
        component: 'Button',
        props: { label: { $: 'onSave' }, onClick: { $: 'onSave' } },
      }),
    )
    expect(data).toMatch(/^\$\.root\.children\[0\]\.props\.label /)
  })
})

describe('a Card in a surface of its own kind', () => {
  const faults = (spec: ScreenSpec) =>
    validateSpec(registry, spec).faults.map(({ path, message }) => `${path} ${message}`)
  const card = (children: SpecElement[] = []): SpecElement => ({
    component: 'Card',
    props: { title: 'Probe' },
    children,
  })
  const list = (body?: 'bare'): SpecElement => ({
    component: 'ListPage',
    props: {
      title: 'Probe',
      emptyState: { $object: { title: 'Nothing yet' } },
      ...(body === undefined ? {} : { body }),
    },
    children: [card()],
  })

  it('is a fault inside a Card, at the inner Card', () => {
    expect(faults(probe([card([card()])]))).toEqual([
      '$.root.children[0].children[0] a Card inside a Card — cards do not nest (`card.md`): group inside a Card with a Stack, or make the inner region its own section of the screen',
    ])
  })

  it('is a fault in a ListPage’s body panel, and none when the body is bare', () => {
    expect(faults(probe([], { root: list() }))).toEqual([
      '$.root.children[0] a Card inside a ListPage’s body panel — cards do not nest (`card.md`): group inside a Card with a Stack, or give the ListPage `"body": "bare"` so the Cards sit on the page',
    ])
    expect(faults(probe([], { root: list('bare') }))).toEqual([])
  })

  it('is no fault in an overlay a Card opens', () => {
    const inDialog: SpecElement = {
      component: 'Dialog',
      props: { title: 'Probe', trigger: { component: 'Button', props: { label: 'Open' } } },
      children: [card()],
    }
    expect(faults(probe([card([inDialog])]))).toEqual([])
  })
})

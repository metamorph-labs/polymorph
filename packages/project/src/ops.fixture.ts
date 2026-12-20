import type { Palette, System } from '@polymorph/theme'

import { checkProject } from './check'
import { ID_PREFIXES, type IdKind } from './ids'
import type { Fault, Project, Screen, ScreenElement } from './model'
import { applyAll, duplicateScreen, type Operation } from './ops'
import { equal, isRecord } from './places'
import { PNG, readJson, registry, ROOT } from './project.fixture'
import type { SystemRegistry } from './system'
import { isNode } from './tree'

/**
 * What the operations' tests share: the registry, the house systems and palettes as their files
 * hold them, ids made from a counter, a starter project that uses every part of the format, and
 * the project checker's faults for a whole project, found once for each project object.
 */

export { PNG, ROOT }

export const REGISTRY: SystemRegistry = registry

/** A house system as `design/systems/<name>.json` holds it. */
export function houseSystem(name: string): System {
  return readJson(`design/systems/${name}.json`) as System
}

/** A house palette as `design/palettes/<name>.json` holds it. */
export function housePalette(name: string): Palette {
  return readJson(`design/palettes/${name}.json`) as Palette
}

/** Ids from a counter, `n_00000001` and on, so a test's ids are the same on every run. */
export function counterIds(start = 0): (kind: IdKind) => string {
  let next = start
  return (kind) => {
    next += 1
    return `${ID_PREFIXES[kind]}_${next.toString(36).padStart(8, '0')}`
  }
}

/** A value with an id given to every element and placed block that lacks one. */
export function withIds<T>(value: T, make: (kind: IdKind) => string): T {
  const walk = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(walk)
    if (!isRecord(item)) return item
    const next: Record<string, unknown> = {}
    if (isNode(item) && item.id === undefined) next['id'] = make('element')
    for (const [key, field] of Object.entries(item)) next[key] = walk(field)
    return next
  }
  return walk(value) as T
}

/**
 * A project that uses every part of the format: two systems and three palettes from the house,
 * a screen with its own pairing, states, a placed block and an image asset, a screen from
 * `design/screens`, frames, a group, an arrow, a note and two threads.
 */
export function starterProject(): Project {
  const make = counterIds(1000)
  const welcome: Screen = withIds(
    {
      spec: 'polymorph-screen/1',
      id: 'scr_welcome0',
      name: 'WelcomeView',
      purpose: 'The first screen a traveller sees, signed in or not.',
      theme: { system: 'pastel', palette: 'amethyst' },
      inputs: [{ name: 'signedIn', type: 'boolean', doc: 'Whether the traveller is signed in.' }],
      states: [
        { id: 'st_signedou', name: 'Signed out', data: { signedIn: false } },
        { id: 'st_signedin', name: 'Signed in', data: { signedIn: true } },
      ],
      root: {
        id: 'n_welcome0',
        component: 'Stack',
        props: { gap: 4 },
        children: [
          { id: 'n_heading0', component: 'Heading', children: ['Welcome'] },
          { component: 'Text', children: ['Plan your next trip.'] },
          {
            component: 'Image',
            props: { src: { $asset: 'ast_hero0000' }, alt: 'A hillside at dawn' },
          },
          { $block: 'blk_promo000', id: 'n_placed00' },
          {
            id: 'n_actions0',
            component: 'Inline',
            props: { gap: 2 },
            children: [
              { id: 'n_start000', component: 'Button', props: { label: 'Start planning' } },
              {
                id: 'n_settings',
                component: 'Button',
                props: { label: 'Settings', variant: 'ghost' },
                states: ['st_signedin'],
              },
            ],
          },
        ],
      },
    } as Screen,
    make,
  )
  const settingsSpec = readJson('design/screens/settings.json') as Omit<Screen, 'id'>
  const settings: Screen = withIds({ ...settingsSpec, id: 'scr_settings' } as Screen, make)
  const promo: ScreenElement = {
    id: 'n_promo000',
    component: 'Card',
    props: { label: 'Summer offer' },
    children: [
      {
        id: 'n_promotxt',
        component: 'Text',
        children: ['Ten percent off every booking this June.'],
      },
    ],
  }
  return {
    manifest: {
      format: 'polymorph-project/1',
      polymorph: '1.0.30',
      name: 'Trips',
      main: { system: 'plain', palette: 'neutral' },
      screens: [welcome.id, settings.id],
      blocks: ['blk_promo000'],
    },
    systems: { plain: houseSystem('plain'), pastel: houseSystem('pastel') },
    palettes: {
      neutral: housePalette('neutral'),
      amethyst: housePalette('amethyst'),
      azure: housePalette('azure'),
    },
    screens: { [welcome.id]: welcome, [settings.id]: settings },
    blocks: {
      blk_promo000: {
        id: 'blk_promo000',
        name: 'Promo card',
        purpose: 'An offer shown on the screens that sell.',
        root: promo,
      },
    },
    assets: {
      ast_hero0000: { id: 'ast_hero0000', kind: 'image', name: 'Hero', file: 'hero.png' },
    },
    files: { ast_hero0000: PNG },
    canvas: {
      frames: [
        {
          id: 'frm_phone000',
          screen: welcome.id,
          x: 0,
          y: 0,
          width: 390,
          height: 844,
          state: 'st_signedou',
        },
        { id: 'frm_desktop0', screen: welcome.id, x: 480, y: 0, width: 1280, height: 800 },
        { id: 'frm_settings', screen: settings.id, x: 1900, y: 0, width: 390, height: 844 },
      ],
      groups: [{ id: 'grp_welcome0', name: 'Welcome', frames: ['frm_phone000', 'frm_desktop0'] }],
      arrows: [
        {
          id: 'arw_settings',
          from: { screen: welcome.id, element: 'n_settings' },
          to: { screen: settings.id },
        },
      ],
      notes: [
        {
          id: 'nte_legal000',
          x: 0,
          y: 900,
          width: 240,
          text: 'Check the offer with legal.',
          kind: 'note',
        },
      ],
    },
    comments: [
      {
        id: 'thr_thread01',
        on: { screen: welcome.id, element: 'n_heading0' },
        resolved: false,
        comments: [
          { id: 'cmt_comment1', author: 'Ada', at: '2026-01-05T10:00:00.000Z', text: 'Warmer?' },
        ],
      },
      {
        id: 'thr_thread02',
        on: { note: 'nte_legal000' },
        resolved: true,
        comments: [
          { id: 'cmt_comment2', author: 'Lin', at: '2026-01-05T11:00:00.000Z', text: 'Done.' },
        ],
      },
    ],
  }
}

/**
 * The starter project grown to `count` screens: the repository's ticket, inbox and new-ticket
 * screens added, then each of the first five screens copied in turn, every copy with ids of its
 * own and a frame where its source has one. Every change goes through `applyAll`, so the project
 * is one the operations made, as a project in Studio is.
 */
export function largeProject(count: number): Project {
  const make = counterIds(500_000)
  const ctx = { registry: REGISTRY, newId: make }
  let project = starterProject()
  const apply = (ops: Operation[]) => {
    const result = applyAll(project, ops, ctx)
    if (!result.ok) throw new Error(JSON.stringify(result.faults))
    project = result.project
  }
  for (const name of ['ticket', 'inbox', 'new-ticket']) {
    const screen = withIds(readJson(`design/screens/${name}.json`) as Screen, make)
    apply([{ type: 'screen.add', screen: { ...screen, id: make('screen') } }])
  }
  for (let copied = 0; Object.keys(project.screens).length < count; copied += 1) {
    const source = project.manifest.screens[copied % 5] as string
    const built = duplicateScreen(project, source, ctx)
    if (!built.ok) throw new Error(JSON.stringify(built.faults))
    apply(built.ops)
  }
  return project
}

const checked = new WeakMap<object, Fault[]>()

/**
 * The project checker's faults for a whole project, or none when it is lawful. A project object
 * checked before has the same faults, so a law that checks after every operation checks each
 * project it reaches once.
 */
export function wholeProjectFaults(project: Project, vocabulary = REGISTRY): Fault[] {
  const known = checked.get(project)
  if (known !== undefined) return known
  const result = checkProject(project, vocabulary)
  const faults = 'faults' in result ? result.faults : []
  checked.set(project, faults)
  return faults
}

/**
 * A project as one string with its keys in order and its bytes spelled out, so two projects are
 * equal when their strings are. A key whose value is `undefined` is written as such, so a change
 * that leaves one behind is not equal to one that removed the key.
 */
export function canonical(value: unknown): string {
  const walk = (item: unknown): unknown => {
    if (item === undefined) return '<undefined>'
    if (item instanceof Uint8Array) return { bytes: [...item] }
    if (Array.isArray(item)) return item.map(walk)
    if (!isRecord(item)) return item
    const next: Record<string, unknown> = {}
    for (const key of Object.keys(item).sort()) next[key] = walk(item[key])
    return next
  }
  return JSON.stringify(walk(value))
}

/** Whether two values are equal key for key and byte for byte; `equal` from the tree module. */
export const same = equal

/** A value frozen to its leaves, so a change made in place throws. */
export function deepFreeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return value
  if (value instanceof Uint8Array) return value
  Object.freeze(value)
  for (const field of Object.values(value)) deepFreeze(field)
  return value
}

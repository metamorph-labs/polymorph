import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { loadRegistry } from '@polymorph/registry'
import type { Palette, System } from '@polymorph/theme'

import {
  blockFaults,
  integrityFaults,
  paletteFaults,
  screenFaults,
  systemFaults,
  type ProjectRegistry,
} from '../integrity'
import type { Element, Fault, Project, Screen } from '../model'
import { isRecord, isTreeNode } from '../tree'

/**
 * What the core's tests share: the registry, the house systems and palettes as their files hold
 * them, ids made from a counter, a starter project that uses every part of the format, and a
 * check of a whole project that reads every part of it.
 */

export const ROOT = resolve(import.meta.dirname, '../../../..')

export const REGISTRY: ProjectRegistry = loadRegistry(ROOT)

/** A house system as `design/systems/<name>.json` holds it. */
export function houseSystem(name: string): System {
  return JSON.parse(readFileSync(resolve(ROOT, `design/systems/${name}.json`), 'utf8')) as System
}

/** A house palette as `design/palettes/<name>.json` holds it. */
export function housePalette(name: string): Palette {
  return JSON.parse(readFileSync(resolve(ROOT, `design/palettes/${name}.json`), 'utf8')) as Palette
}

/** Ids from a counter, `n_00000001` and on, so a test's ids are the same on every run. */
export function counterIds(start = 0): (prefix: string) => string {
  let next = start
  return (prefix) => {
    next += 1
    return `${prefix}_${next.toString(36).padStart(8, '0')}`
  }
}

/** A value with an id given to every element and placed block that lacks one. */
export function withIds<T>(value: T, make: (prefix: string) => string): T {
  const walk = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(walk)
    if (!isRecord(item)) return item
    const next: Record<string, unknown> = {}
    if (isTreeNode(item) && item.id === undefined) next['id'] = make('n')
    for (const [key, field] of Object.entries(item)) next[key] = walk(field)
    return next
  }
  return walk(value) as T
}

/** A small PNG's first bytes: enough to be an image's file. */
export const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82])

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
  const settingsSpec = JSON.parse(
    readFileSync(resolve(ROOT, 'design/screens/settings.json'), 'utf8'),
  ) as Omit<Screen, 'id'>
  const settings: Screen = withIds({ ...settingsSpec, id: 'scr_settings' } as Screen, make)
  const promo: Element = withIds(
    {
      id: 'n_promo000',
      component: 'Card',
      props: { label: 'Summer offer' },
      children: [{ component: 'Text', children: ['Ten percent off every booking this June.'] }],
    } as Element,
    make,
  )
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
        id: 'cmt_thread01',
        on: { screen: welcome.id, element: 'n_heading0' },
        resolved: false,
        comments: [
          { id: 'cmt_comment1', author: 'Ada', at: '2026-01-05T10:00:00.000Z', text: 'Warmer?' },
        ],
      },
      {
        id: 'cmt_thread02',
        on: { note: 'nte_legal000' },
        resolved: true,
        comments: [
          { id: 'cmt_comment2', author: 'Lin', at: '2026-01-05T11:00:00.000Z', text: 'Done.' },
        ],
      },
    ],
  }
}

/** Faults already found, by the objects they were found in: a screen, its blocks and its assets. */
const screenCache = new WeakMap<object, WeakMap<object, WeakMap<object, Fault[]>>>()
const documentCache = new WeakMap<object, Fault[]>()

function cachedScreen(project: Project, screen: Screen, registry: ProjectRegistry): Fault[] {
  const byBlocks = screenCache.get(screen) ?? new WeakMap<object, WeakMap<object, Fault[]>>()
  screenCache.set(screen, byBlocks)
  const byAssets = byBlocks.get(project.blocks) ?? new WeakMap<object, Fault[]>()
  byBlocks.set(project.blocks, byAssets)
  const known = byAssets.get(project.assets)
  if (known !== undefined) return known
  const faults = screenFaults(project, screen, registry)
  byAssets.set(project.assets, faults)
  return faults
}

function cachedDocument(document: object, find: () => Fault[]): Fault[] {
  const known = documentCache.get(document)
  if (known !== undefined) return known
  const faults = find()
  documentCache.set(document, faults)
  return faults
}

/**
 * Every fault of a whole project: ids and references, every screen and block against the
 * registry, every system and palette against the theme. It reads every part, where an operation
 * is checked only on the parts it touched, so a law that runs it after each operation finds a
 * change that reached further than it said. A screen, a system or a palette that is the same
 * object as one checked before, beside the same blocks and assets, has the same faults, so those
 * are found once.
 */
export function wholeProjectFaults(project: Project, registry = REGISTRY): Fault[] {
  const faults = integrityFaults(project)
  if (faults.length > 0) return faults
  for (const screen of Object.values(project.screens)) {
    faults.push(...cachedScreen(project, screen, registry))
  }
  for (const id of Object.keys(project.blocks)) faults.push(...blockFaults(project, id, registry))

  for (const [name, system] of Object.entries(project.systems)) {
    faults.push(...cachedDocument(system, () => systemFaults(project, name, registry)))
  }
  for (const [name, palette] of Object.entries(project.palettes)) {
    faults.push(...cachedDocument(palette, () => paletteFaults(project, name)))
  }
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

/**
 * Whether two values are equal key for key and byte for byte, in any key order. A key whose value
 * is `undefined` is a key, so a change that leaves one behind is not equal to one that removed
 * it. Objects that are the same object are equal without a look inside, which is what makes the
 * check quick on projects that share most of their parts.
 */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a instanceof Uint8Array || b instanceof Uint8Array) {
    return (
      a instanceof Uint8Array &&
      b instanceof Uint8Array &&
      a.length === b.length &&
      a.every((byte, index) => byte === b[index])
    )
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => same(item, b[index]))
    )
  }
  if (!isRecord(a) || !isRecord(b)) return false
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((key) => key in b && same(a[key], b[key]))
}

/** A value frozen to its leaves, so a change made in place throws. */
export function deepFreeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return value
  if (value instanceof Uint8Array) return value
  Object.freeze(value)
  for (const field of Object.values(value)) deepFreeze(field)
  return value
}

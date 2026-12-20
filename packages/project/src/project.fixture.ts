import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { loadRegistry } from '@polymorph/registry'

import { assignScreenIds, idMaker, type RandomBytes } from './ids'
import { PROJECT_FORMAT, SCREEN_FORMAT, type Project, type Screen } from './model'

/**
 * A lawful project to test against, built from the repository's own documents: the `plain`
 * system and the `neutral` palette, Relay's settings screen, and a welcome screen that places a
 * block, names an image and shows a part in one state only. Its ids are fixed or drawn from a
 * seeded source, so every run builds the same project.
 */

export const ROOT = resolve(import.meta.dirname, '../../..')

export const registry = loadRegistry(ROOT)

/** A repository file, read as JSON. */
export const readJson = (path: string): unknown =>
  JSON.parse(readFileSync(resolve(ROOT, path), 'utf8')) as unknown

/** Random bytes that repeat for a seed (mulberry32), for ids a test can predict. */
export function seeded(seed: number): RandomBytes {
  let state = seed >>> 0
  return (bytes) => {
    for (let index = 0; index < bytes.length; index += 1) {
      state = (state + 0x6d2b79f5) >>> 0
      let t = state
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      bytes[index] = ((t ^ (t >>> 14)) >>> 0) & 255
    }
    return bytes
  }
}

/** A PNG's signature and header, which is what `sniff` reads. */
export const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
])

export const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 12h16"/></svg>'

export const WELCOME: Screen = {
  spec: SCREEN_FORMAT,
  id: 'scr_welcome0',
  name: 'WelcomeView',
  purpose: 'Greets a person and starts them off.',
  theme: { system: 'plain', palette: 'neutral' },
  inputs: [
    { name: 'signedIn', type: 'boolean' },
    { name: 'onStart', type: '() => void' },
  ],
  states: [
    { id: 'st_signedin', name: 'Signed in', data: { signedIn: true } },
    { id: 'st_signedot', name: 'Signed out', data: { signedIn: false } },
  ],
  root: {
    id: 'n_stack000',
    component: 'Stack',
    children: [
      {
        id: 'n_image000',
        component: 'Image',
        props: { alt: 'Fernlight', src: { $asset: 'ast_logo0000' } },
      },
      { id: 'n_hello000', component: 'Text', children: ['Welcome back'], states: ['st_signedin'] },
      {
        id: 'n_start000',
        component: 'Button',
        props: { label: 'Start', onClick: { $: 'onStart' } },
      },
      { $block: 'blk_help0000', id: 'n_helpat00' },
    ],
  },
}

/** The starter project: two screens, a block, two assets, a canvas and two threads. */
export function starter(): Project {
  const make = idMaker(new Set(), seeded(7))
  const settings = assignScreenIds(
    { ...(readJson('design/screens/settings.json') as Screen), id: 'scr_settings' },
    make,
  )
  return {
    manifest: {
      format: PROJECT_FORMAT,
      polymorph: '1.0.30',
      name: 'Relay',
      main: { system: 'plain', palette: 'neutral' },
      screens: [WELCOME.id, settings.id],
      blocks: ['blk_help0000'],
    },
    systems: { plain: readJson('design/systems/plain.json') as Project['systems'][string] },
    palettes: { neutral: readJson('design/palettes/neutral.json') as Project['palettes'][string] },
    screens: { [WELCOME.id]: structuredClone(WELCOME), [settings.id]: settings },
    blocks: {
      blk_help0000: {
        id: 'blk_help0000',
        name: 'Help footer',
        purpose: 'Where to write for help.',
        root: { id: 'n_helptext', component: 'Text', children: ['Need help? Write to us.'] },
      },
    },
    assets: {
      ast_logo0000: { id: 'ast_logo0000', kind: 'image', name: 'Logo', file: 'logo.png' },
      ast_arrow000: { id: 'ast_arrow000', kind: 'icon', name: 'Arrow', file: 'arrow.svg' },
    },
    files: {
      ast_logo0000: PNG.slice(),
      ast_arrow000: new TextEncoder().encode(ICON),
    },
    canvas: {
      frames: [
        { id: 'frm_welcome0', screen: WELCOME.id, x: 0, y: 0, width: 390, height: 844 },
        {
          id: 'frm_welcome1',
          screen: WELCOME.id,
          x: 440,
          y: 0,
          width: 390,
          height: 844,
          state: 'st_signedot',
          mode: 'dark',
        },
        { id: 'frm_settings', screen: settings.id, x: 880, y: 0, width: 1280, height: 800 },
      ],
      groups: [{ id: 'grp_welcome0', name: 'Welcome', frames: ['frm_welcome0', 'frm_welcome1'] }],
      arrows: [
        {
          id: 'arw_start000',
          from: { screen: WELCOME.id, element: 'n_start000' },
          to: { screen: settings.id },
        },
      ],
      notes: [
        { id: 'nte_first000', x: 0, y: 900, width: 320, text: 'First run only.', kind: 'note' },
      ],
    },
    comments: [
      {
        id: 'thr_start000',
        on: { screen: WELCOME.id, element: 'n_start000' },
        resolved: false,
        comments: [
          { id: 'cmt_start000', author: 'Ada', at: '2026-12-20T10:00:00.000Z', text: 'Bigger?' },
        ],
      },
      {
        id: 'thr_note0000',
        on: { note: 'nte_first000' },
        resolved: true,
        comments: [
          { id: 'cmt_note0000', author: 'Ada', at: '2026-12-20T10:05:00Z', text: 'Agreed.' },
        ],
      },
    ],
  }
}

/**
 * A project in format 0, the format before lasting ids, as its folder held it: no ids anywhere,
 * the manifest's screens an object from name to file, and frames that name their screen.
 */
export function version0(): Map<string, string | Uint8Array> {
  const text = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`
  return new Map<string, string | Uint8Array>([
    [
      'project.json',
      text({
        format: 'polymorph-project/0',
        polymorph: '1.0.30',
        name: 'Relay',
        main: { system: 'plain', palette: 'neutral' },
        screens: { WelcomeView: 'screens/welcome.json', SettingsView: 'screens/settings.json' },
      }),
    ],
    ['systems/plain.json', text(readJson('design/systems/plain.json'))],
    ['palettes/neutral.json', text(readJson('design/palettes/neutral.json'))],
    [
      'screens/welcome.json',
      text({
        spec: 'polymorph-screen/1',
        name: 'WelcomeView',
        purpose: 'Greets a person and starts them off.',
        inputs: [{ name: 'onStart', type: '() => void' }],
        root: {
          component: 'Stack',
          children: [
            { component: 'Text', children: ['Welcome'] },
            { component: 'Button', props: { label: 'Start', onClick: { $: 'onStart' } } },
          ],
        },
      }),
    ],
    ['screens/settings.json', text(readJson('design/screens/settings.json'))],
    [
      'canvas.json',
      text({
        frames: [
          { screen: 'WelcomeView', x: 0, y: 0, width: 390, height: 844 },
          { screen: 'SettingsView', x: 440, y: 0, width: 390, height: 844 },
        ],
        notes: [{ x: 0, y: -80, width: 240, text: 'First run', kind: 'note' }],
      }),
    ],
  ])
}

/**
 * The starter with the repository's ticket and inbox screens added, which draw lists (`$each`),
 * choices (`$when`), objects (`$object`) and props that hold elements.
 */
export function withHouseScreens(): Project {
  const project = starter()
  const make = idMaker(new Set(), seeded(29))
  for (const name of ['ticket', 'inbox']) {
    const screen = assignScreenIds(readJson(`design/screens/${name}.json`) as Screen, make)
    project.screens[screen.id] = screen
    project.manifest.screens.push(screen.id)
  }
  return project
}

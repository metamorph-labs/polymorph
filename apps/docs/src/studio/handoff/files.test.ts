import { fromFiles, type Project } from '@polymorph/project'
import { composeTheme, resolveTheme } from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { smallProject } from '../storage/project.fixture'
import type { Emission } from './emit'
import { handoffFiles, kotlinTheme, readme, zipEntries } from './files'
import { pairingsOf, showsImages } from './paths'
import { promptFor } from './prompt'

/**
 * A handoff's files, README and prompt, from emissions given here: the emitters themselves run in
 * the engine worker, which `HandoffPanel.test.tsx` and the engine's own test drive in a browser.
 */

const project = (): Project => smallProject()
const welcome = (from: Project) => from.screens['scr_welcome0'] as Project['screens'][string]

const CODE: Emission = { kind: 'code', code: 'export function WelcomeView() {}\n' }
const REFUSED: Emission = {
  kind: 'refused',
  reasons: ['A native screen’s root is a page archetype that draws the four load states.'],
}

const input = (from: Project, code: Parameters<typeof handoffFiles>[0]['code']) => ({
  project: from,
  screens: [welcome(from)],
  code,
  registry: REGISTRY,
  version: '1.0.30',
  folder: 'relay-handoff',
})

describe('a handoff’s files', () => {
  it('holds each target’s code, the system for each target, the design project and the two texts', () => {
    const from = project()
    const result = handoffFiles(
      input(from, {
        react: new Map([['scr_welcome0', CODE]]),
        elements: new Map([['scr_welcome0', { kind: 'elements' }]]),
        ios: new Map([['scr_welcome0', REFUSED]]),
        android: new Map([['scr_welcome0', REFUSED]]),
      }),
    )
    if (!result.ok) throw new Error(result.reason)
    const paths = result.files.map((file) => file.path)
    expect(paths.slice(0, 2)).toEqual(['README.md', 'PROMPT.md'])
    expect(paths).toContain('react/WelcomeView.tsx')
    expect(paths).toContain('html/plain-neutral.css')
    expect(paths).toContain('ios/plain-neutral.json')
    expect(paths).toContain('android/Plain_Neutral.kt')
    expect(paths).toContain('design/project.json')
    expect(paths).toContain('design/screens/welcome-view.json')
    expect(paths).toContain('design/assets/images/logo.png')
    // A screen a target cannot draw has no file, and the comments stay with the designers.
    expect(paths).not.toContain('ios/WelcomeView.swift')
    expect(paths).not.toContain('design/comments.json')
    expect(paths.filter((path) => path.startsWith('vue/'))).toEqual([])
  })

  it('keeps the design project readable by the project checker', () => {
    const from = project()
    const result = handoffFiles(input(from, { react: new Map([['scr_welcome0', CODE]]) }))
    if (!result.ok) throw new Error(result.reason)
    const design = new Map(
      result.files
        .filter((file) => file.path.startsWith('design/'))
        .map((file) => [file.path.slice('design/'.length), file.contents]),
    )
    const read = fromFiles(design, REGISTRY)
    if ('faults' in read) throw new Error(JSON.stringify(read.faults))
    expect(read.project.manifest.name).toBe('Relay')
    expect(read.project.comments).toEqual([])
  })

  it('says in the README where each screen is, and why a target has none', () => {
    const from = project()
    const text = readme(
      input(from, {
        react: new Map([['scr_welcome0', CODE]]),
        ios: new Map([['scr_welcome0', REFUSED]]),
      }),
      false,
    )
    expect(text).toContain(
      '| Welcome view | `react/WelcomeView.tsx` | None: A native screen’s root',
    )
    expect(text).toContain('`design/systems/plain.json`')
    expect(text).toContain("polymorphTheme({ systems: ['relay-handoff/design/systems/plain.json']")
    expect(text).toContain('`ios/plain-neutral.json`')
    expect(text).toContain('npx -y @metamorph-labs/polymorph@1.0.30 project check design')
  })

  it('writes the Compose theme for the app’s own module, with no package and every type imported', () => {
    const from = project()
    const theme = resolveTheme(
      composeTheme(from.systems['plain'] as never, from.palettes['neutral'] as never),
    )
    const kotlin = kotlinTheme(theme, { system: 'plain', palette: 'neutral' })
    expect(kotlin).not.toMatch(/^package /m)
    expect(kotlin).not.toContain('pnpm emit:native')
    expect(kotlin).toContain('import dev.polymorph.tokens.PMTheme\n')
    expect(kotlin).toContain('import dev.polymorph.tokens.PMRgba\n')
    expect(kotlin).toContain('internal object Plain_Neutral {')
    // Every theme type the object builds is imported.
    const used = new Set(kotlin.slice(kotlin.indexOf('internal object')).match(/\bPM[A-Z]\w*/g))
    for (const type of used) expect(kotlin).toContain(`import dev.polymorph.tokens.${type}\n`)
  })

  it('puts every file under the handoff’s folder in a ZIP', () => {
    const entries = zipEntries([{ path: 'README.md', contents: '# Relay' }], 'relay-handoff')
    expect(entries.map((entry) => entry.path)).toEqual(['relay-handoff/README.md'])
    expect(new TextDecoder().decode(entries[0]?.bytes)).toBe('# Relay')
  })

  it('refuses a handoff whose system cannot be built, with the reason', () => {
    const from = project()
    const broken = { ...from, screens: { ...from.screens } }
    const screen = welcome(broken)
    broken.screens['scr_welcome0'] = { ...screen, theme: { system: 'gone', palette: 'neutral' } }
    const result = handoffFiles(input(broken, { ios: new Map() }))
    expect(result).toEqual({
      ok: false,
      reason: 'The project no longer has the system “gone” or the palette “neutral”.',
    })
  })
})

describe('the prompt for the developer’s agent', () => {
  it('names the files, the system and the commands that check them, for a web framework', () => {
    const from = project()
    const prompt = promptFor({
      project: from,
      screens: [welcome(from)],
      target: 'react',
      folder: 'relay-handoff',
      version: '1.0.30',
      emissions: new Map([['scr_welcome0', CODE]]),
    })
    expect(prompt).toContain(
      'Build the screen “Welcome view” of the design “Relay” into this React app.',
    )
    expect(prompt).toContain('`relay-handoff/react/WelcomeView.tsx`')
    expect(prompt).toContain('`relay-handoff/design/systems/plain.json`')
    expect(prompt).toContain('`WelcomeViewStates`')
    expect(prompt).toContain('npx -y @metamorph-labs/polymorph@1.0.30 agents --framework react')
    expect(prompt).toContain('npx -y @metamorph-labs/polymorph@1.0.30 validate')
    expect(prompt).toContain('npx -y @metamorph-labs/polymorph@1.0.30 check src')
    expect(prompt).toContain(
      'npx -y @metamorph-labs/polymorph@1.0.30 project check relay-handoff/design',
    )
    // The screen shows the project's logo, so the images are named.
    expect(prompt).toContain('relay-handoff/design/assets/images/')
    expect(prompt).not.toContain('npx polymorph')
  })

  it('says why a phone has no code for a screen and what to build it from', () => {
    const from = project()
    const prompt = promptFor({
      project: from,
      screens: [welcome(from)],
      target: 'ios',
      folder: 'handoff',
      version: '1.0.30',
      emissions: new Map([['scr_welcome0', REFUSED]]),
    })
    expect(prompt).toContain('Welcome view has no SwiftUI code: A native screen’s root')
    expect(prompt).toContain('card --platform ios')
    expect(prompt).toContain('PMTheme(tokenDocument: data)')
    expect(prompt).toContain('`handoff/ios/plain-neutral.json`')
    expect(prompt).toContain('PolymorphLint')
  })

  it('asks for HTML pages from the design files, since no emitter writes them', () => {
    const from = project()
    const prompt = promptFor({
      project: from,
      screens: [welcome(from)],
      target: 'elements',
      folder: 'handoff',
      version: '1.0.30',
    })
    expect(prompt).toContain('`handoff/design/screens/welcome-view.json`')
    expect(prompt).toContain('card --framework elements')
    expect(prompt).toContain('`handoff/html/plain-neutral.css`')
    expect(prompt).toContain('data-system="plain"')
  })

  it('lists the systems per screen when the screens wear more than one', () => {
    const from = project()
    const second = {
      ...welcome(from),
      id: 'scr_second0',
      name: 'Second',
      theme: { system: 'plain', palette: 'other' },
    }
    from.palettes['other'] = { ...(from.palettes['neutral'] as object), name: 'other' } as never
    from.screens['scr_second0'] = second
    expect(pairingsOf(from, [welcome(from), second]).map(({ pairing }) => pairing.palette)).toEqual(
      ['neutral', 'other'],
    )
    const prompt = promptFor({
      project: from,
      screens: [welcome(from), second],
      target: 'vue',
      folder: 'handoff',
      version: '1.0.30',
    })
    expect(prompt).toContain('The screens wear these systems.')
    expect(prompt).toContain('- “plain” with the palette “other”')
  })

  it('finds the images a screen shows itself or through a block', () => {
    const from = project()
    expect(showsImages(from, [welcome(from)])).toBe(true)
    const plain = { ...welcome(from), root: { id: 'n_x', component: 'Stack', children: [] } }
    expect(showsImages(from, [plain as never])).toBe(false)
  })
})

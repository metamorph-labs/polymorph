import type { Palette, System } from '@polymorph/engine'
import type { ScreenSpec } from '@polymorph/spec/schema'
import type { Options as PrettierOptions } from 'prettier'
import { afterAll, describe, expect, it } from 'vitest'

import prettierConfig from '../../../../../.prettierrc.json'
import tripsSettingsView from '../../../../../apps/trips/src/screens/emitted/SettingsView.tsx?raw'
import tripsSettings from '../../../../../apps/trips/screens/settings.json'
import inbox from '../../../../../design/screens/inbox.json'
import androidInboxScreen from '../../../../../platforms/android/examples/relay/src/main/kotlin/dev/polymorph/examples/relay/InboxScreen.kt?raw'
import androidInbox from '../../../../../platforms/android/examples/relay/Screens/inbox.json'
import iosInbox from '../../../../../platforms/ios/Examples/Relay/Screens/inbox.json'
import iosInboxView from '../../../../../platforms/ios/Examples/Relay/Sources/RelayExample/InboxView.swift?raw'
import { ASSETS, BLOCKS, TEAM } from '../../../../../packages/spec/fixtures/studio'
import { REGISTRY } from '../../registry'
import { startStudioEngine } from './client'

/**
 * Studio's engine in a real browser: the module worker starts, loads Prettier's standalone build
 * and TypeScript on first use, emits one screen for every framework and platform, and proposes and
 * audits a theme. `packages/spec/src/emit-browser.test.ts` holds the browser entry's output to the
 * node entry's for every screen; this file holds that the worker runs it in a page. Where the
 * repository keeps a screen the emitter wrote, the worker must write the same file.
 */

const engine = startStudioEngine(REGISTRY)
afterAll(() => engine.close())

const spec = (document: unknown) => document as ScreenSpec

/** The marker every emitted file's header holds (`EMITTED_MARKER`). */
const MARKER = 'Emitted from a screen spec'

describe('Studio’s engine, in a worker', () => {
  it('emits one screen for every web framework', async () => {
    const sources = {
      react: '@polymorph/react-ui',
      vue: '@polymorph/vue-ui',
      svelte: '@polymorph/svelte-ui',
      solid: '@polymorph/solid-ui',
      angular: '@polymorph/angular-ui',
    } as const
    for (const [target, source] of Object.entries(sources)) {
      // Prettier's defaults, which write double quotes, as a project with no config gets.
      const code = await engine.emit(spec(inbox), target as keyof typeof sources)
      expect(code, target).toContain(MARKER)
      expect(code, target).toContain(`from "${source}"`)
      expect(code, target).toContain('InboxView')
    }
  }, 120_000)

  it('writes the file the repository keeps, with the project’s Prettier options', async () => {
    const code = await engine.emit(spec(tripsSettings), 'react', {
      prettier: prettierConfig as PrettierOptions,
    })
    expect(code).toBe(tripsSettingsView)
  }, 60_000)

  it('emits SwiftUI and Compose against the member packages it loads as data', async () => {
    expect(await engine.emit(spec(iosInbox), 'ios')).toBe(iosInboxView)
    expect(
      await engine.emit(spec(androidInbox), 'android', {
        filepath: 'src/main/kotlin/dev/polymorph/examples/relay/InboxScreen.kt',
      }),
    ).toBe(androidInboxScreen)
  }, 120_000)

  it('emits a design project’s screen with its blocks and assets, for the web and the phones', async () => {
    const options = { blocks: BLOCKS, assets: ASSETS }
    const react = await engine.emit(TEAM, 'react', options)
    expect(react).toContain('Say hello to the team.')
    expect(react).toContain('assets/images/logo.svg')
    expect(react).toContain('export const TeamViewStates')
    expect(react).toContain('The screen wears the system `plain` and the palette `zinc`.')
    const swift = await engine.emit(TEAM, 'ios', options)
    expect(swift).toContain('Say hello to the team.')
    await expect(engine.emit(TEAM, 'vue')).rejects.toMatchObject({ name: 'LoweringError' })
  }, 120_000)

  it('refuses the elements with the reason the command line gives', async () => {
    await expect(engine.emit(spec(inbox), 'elements')).rejects.toMatchObject({
      name: 'UnemittedFrameworkError',
      message: expect.stringContaining('a screen is not emitted for elements'),
    })
  })

  it('proposes a theme from words, says which it read, and audits what it proposed', async () => {
    const proposal = await engine.propose('calm, slightly zesty, editorial, for Ledger')
    expect(proposal.lawful).toBe(true)
    expect(proposal.words.map(({ text, reading }) => [text, reading])).toEqual([
      ['calm', 'read'],
      ['slightly', 'unread'],
      ['zesty', 'unknown'],
      ['editorial', 'read'],
      ['for Ledger', 'name'],
    ])
    const audit = await engine.audit(proposal.system as System, proposal.palette as Palette)
    expect(audit.faults).toEqual([])
    expect(audit.lawful).toBe(true)
    expect(audit.checked).toBeGreaterThan(0)
    expect(audit.css).toContain('--pm-')
  }, 60_000)

  it('proposes from the house system it is told to start from', async () => {
    const proposal = await engine.propose('calm, editorial', undefined, { system: 'journal' })
    expect(proposal.basedOn.system).toBe('journal')
    expect(proposal.basedOn.why).toBe('The system named.')
    expect(proposal.lawful).toBe(true)
  }, 60_000)

  it('audits an exception the registry refuses, with the law’s words', async () => {
    const proposal = await engine.propose('calm')
    const system = proposal.system as System
    const refused: System = {
      ...system,
      overrides: {
        ...system.overrides,
        exceptions: [
          {
            component: 'zeppelin',
            family: 'radius',
            class: 'control',
            step: 'sm',
            because: 'A probe.',
          },
        ],
      },
    }
    const audit = await engine.audit(refused, proposal.palette as Palette)
    expect(audit.lawful).toBe(false)
    expect(audit.faults).toContain(
      "exceptions: no member called 'zeppelin' — an exception addresses a component by its slug, " +
        'and this one answers to nobody',
    )
  }, 60_000)
})

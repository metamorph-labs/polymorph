import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { checkProject, placedBlocks, toFiles, type Project, type Screen } from '@polymorph/project'
import { loadRegistry } from '@polymorph/registry'
import { memberNames, VOCABULARY } from '@polymorph/screen/vocabulary'
import { createScreen, type ScreenOptions } from '@polymorph/screen/walk'
import { checkSpec, emitCheckedScreen, type CheckOptions, type ScreenSpec } from '@polymorph/spec'
import { describe, expect, it } from 'vitest'

import { drawnData, expandScreen, expandTree } from '../../screen/expand'
import { STARTER_FILES } from './files'
import { loadStarter } from './starter'

/**
 * The law over the starter project: the project core reads its files as they are, writes them
 * back byte for byte, and every screen validates, emits for every web framework, and draws in
 * every state with no fault as Studio's frame draws it (`../../screen/expand.ts`).
 */

const ROOT = join(import.meta.dirname, '../../../../..')
const registry = loadRegistry(ROOT)
const readJson = (path: string): unknown => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))

/** The web frameworks a screen is emitted for. The screens' AppShell is no native page. */
const FRAMEWORKS = ['react', 'vue', 'svelte', 'solid', 'angular'] as const

const project: Project = await loadStarter()
const screens: Screen[] = project.manifest.screens.map((id) => project.screens[id] as Screen)
const blocks = Object.fromEntries(
  Object.entries(project.blocks).map(([id, block]) => [id, { root: block.root }]),
)

describe('the starter project', () => {
  it('is a project the core accepts, with every part it lists', () => {
    const checked = checkProject(project, registry)
    expect('faults' in checked ? checked.faults : []).toEqual([])
    expect(screens.length).toBe(Object.keys(project.screens).length)
    expect(project.manifest.blocks.length).toBe(Object.keys(project.blocks).length)
  })

  it('is written as the core writes it, so opening it and saving it changes no file', () => {
    const written = toFiles(project)
    expect([...written.keys()].sort()).toEqual([...STARTER_FILES.keys()].sort())
    for (const [path, content] of written) expect(content, path).toBe(STARTER_FILES.get(path))
  })

  it('wears the house default pairing, as the repository holds it', () => {
    // The house default is a system, and the system names its own palette.
    const { system } = readJson('design/defaults.json') as { system: string }
    const document = readJson(`design/systems/${system}.json`) as { defaultPalette: string }
    const palette = document.defaultPalette
    expect(project.manifest.main).toEqual({ system, palette })
    expect(Object.keys(project.systems)).toEqual([system])
    expect(Object.keys(project.palettes)).toEqual([palette])
    expect(project.systems[system]).toEqual(document)
    expect(project.palettes[palette]).toEqual(readJson(`design/palettes/${palette}.json`))
    for (const screen of screens) expect(screen.theme, screen.name).toBeUndefined()
  })

  it('has a Default state first on every screen', () => {
    for (const screen of screens) expect(screen.states?.[0]?.name, screen.name).toBe('Default')
  })

  it('places a frame on the canvas for every screen', () => {
    const framed = new Set(project.canvas.frames.map((frame) => frame.screen))
    expect([...framed].sort()).toEqual([...project.manifest.screens].sort())
  })

  it.each(screens.map((screen) => [screen.name, screen] as const))(
    '%s validates and emits for every web framework',
    { timeout: 120_000 },
    async (_name, screen) => {
      // A project's screen is a screen spec with the project's additions, which the emitter
      // lowers; the two types are declared apart.
      const spec = screen as unknown as ScreenSpec
      const held = Object.fromEntries(
        placedBlocks(screen.root).map((id) => [id, blocks[id]]),
      ) as unknown as CheckOptions['blocks']
      for (const framework of FRAMEWORKS) {
        const named = `${screen.name} for ${framework}`
        const checked = await checkSpec(registry, spec, { framework, blocks: held })
        expect(checked.faults, named).toEqual([])
        // `checkSpec` stops at validation when a screen cannot be lowered, so the emission is
        // asked for by itself too.
        const emitted = await emitCheckedScreen(spec, { framework, registry, blocks: held })
        expect(emitted.fatal, named).toBeNull()
        expect(emitted.violations, named).toEqual([])
        expect(emitted.code, named).toContain(screen.name)
      }
    },
  )

  it.each(screens.map((screen) => [screen.name, screen] as const))(
    "%s draws in every state with no fault, as Studio's frame draws it",
    (_name, screen) => {
      for (const state of screen.states ?? []) {
        const data = drawnData(screen as unknown as Record<string, unknown>, state.id)
        const drawn = createScreen({
          document: expandScreen(screen as unknown as Record<string, unknown>, data),
          blocks: Object.fromEntries(
            Object.entries(blocks).map(([id, block]) => [
              id,
              { root: expandTree(block.root, data) },
            ]),
          ) as unknown as ScreenOptions['blocks'],
          vocabulary: VOCABULARY,
          members: memberNames(VOCABULARY),
          fill: 'sample',
          state: state.id,
        })
        expect(drawn.faults, `${screen.name}, ${state.name}`).toEqual([])
      }
    },
  )
})

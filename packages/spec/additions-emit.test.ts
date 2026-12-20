import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import { loadRegistry, type Registry } from '@polymorph/registry'
import { compile } from 'svelte/compiler'
import { afterAll, describe, expect, it } from 'vitest'

import { ASSETS, BLOCKS, MEMBERS_MODULE, TEAM } from './fixtures/studio'
import { emitScreen, type EmitOptions } from './src/emit'
import { emitCheckedScreen, validateSpec } from './src/lawful'
import { LoweringError, lowerScreen } from './src/lower'
import { readNativePackage } from './src/native-package'
import type { ScreenSpec, SpecElement } from './src/schema'

/**
 * Every emitter on a screen a design project wrote: lasting ids, a pairing, states, a placed
 * block and an asset. The emitter lowers the screen first (`lower.ts`), so the file is the one the
 * lowered spec emits, with two things more from the spec as written: the header names the pairing
 * the screen wears, and a web framework's file exports the states' data beside the component,
 * typed by its props. The React file is typechecked against the vocabulary's own types, the Vue
 * and Svelte files compile with their frameworks' compilers, and each web file passes the red
 * rules. A native emitter has no place for sample data, so a SwiftUI or Compose screen has the
 * pairing in its header and no states.
 */

const ROOT = resolve(import.meta.dirname, '../..')
const registry: Registry = loadRegistry(ROOT)
const EMITTED = resolve(import.meta.dirname, '.emitted-studio')

const PROJECT = { blocks: BLOCKS, assets: ASSETS }
const PAIRING = 'The screen wears the system `plain` and the palette `zinc`.'

const WEB = ['react', 'solid', 'vue', 'svelte', 'angular'] as const

const EXTENSION = { react: 'tsx', solid: 'tsx', vue: 'vue', svelte: 'svelte', angular: 'ts' }

/** Emitted where a screen of the repository would be, so the repository's Prettier config applies. */
const emitFor = (spec: ScreenSpec, framework: (typeof WEB)[number], more: EmitOptions = {}) =>
  emitScreen(spec, {
    framework,
    registry,
    filepath: resolve(EMITTED, `${spec.name}.${EXTENSION[framework]}`),
    ...more,
  })

afterAll(() => {
  rmSync(EMITTED, { recursive: true, force: true })
})

describe('a web screen a design project wrote', () => {
  for (const framework of WEB) {
    it(`emits for ${framework} as its lowered spec does, with the pairing and the states`, async () => {
      const code = await emitFor(TEAM, framework, PROJECT)
      const lowered = await emitFor(lowerScreen(TEAM, PROJECT), framework)

      expect(code).toContain(PAIRING)
      expect(code).toContain('export const TeamViewStates = {')
      expect(code).toContain('satisfies Record<string, Partial<TeamViewProps>>')
      expect(code).toMatch(/loaded: \{\s*screenState: 'loaded',\s*members: \[/)
      expect(code).toMatch(/empty: \{ screenState: 'empty', members: \[\] \}/)

      // Take away the two additions, and the file is the lowered spec's, byte for byte.
      const without = code
        .replace(/\n \*\n \* The screen wears [^\n]*/, '')
        .replace(/\n\n<script lang="ts">\n\/\*\* The data of each state[\s\S]*?<\/script>/, '')
        .replace(/\n\n\/\*\* The data of each state[\s\S]*?satisfies Record<[^\n]*/, '')
      expect(without).toBe(lowered)
    })

    it(`passes the red rules for ${framework}`, async () => {
      const checked = await emitCheckedScreen(TEAM, { framework, registry, ...PROJECT })
      expect(checked.fatal).toBeNull()
      expect(checked.violations).toEqual([])
    })
  }

  it('refuses to emit a screen whose block or asset is not given, at its place', async () => {
    await expect(emitScreen(TEAM, { framework: 'react' })).rejects.toThrow(LoweringError)
    const checked = await emitCheckedScreen(TEAM, { framework: 'react', blocks: BLOCKS })
    expect(checked.code).toBe('')
    expect(checked.faults).toEqual([
      {
        path: '$.root.children[2].props.src',
        message: 'the design project holds no asset `ast_logo0001` — name an asset it holds',
      },
    ])
  })

  it('places a red rule’s report on the element as written', async () => {
    // A second page opener, inside the block the screen places and inside a state.
    const spec = structuredClone(TEAM)
    ;(spec.root.children as SpecElement[]).push({
      id: 'n_hero0001',
      component: 'Hero',
      states: ['st_empty001'],
      props: { title: 'Team' },
    })
    const blocks = {
      blk_banner01: { root: { component: 'PageHeader', props: { title: 'Team' } } },
    }
    const checked = await emitCheckedScreen(spec, {
      framework: 'react',
      registry,
      blocks,
      assets: ASSETS,
    })
    expect(checked.violations.length).toBeGreaterThan(0)
    for (const fault of checked.faults) {
      expect(['$.root.children[1]', '$.root.children[5]', '$.root']).toContain(
        fault.path.replace(/\.props\..*$/, ''),
      )
    }
  })

  it('emits React the vocabulary’s types accept, its states’ data included', async () => {
    mkdirSync(EMITTED, { recursive: true })
    writeFileSync(resolve(EMITTED, 'members.ts'), MEMBERS_MODULE)
    writeFileSync(
      resolve(EMITTED, 'TeamView.tsx'),
      await emitScreen(TEAM, { ...PROJECT, filepath: resolve(EMITTED, 'TeamView.tsx') }),
    )
    // A state whose data the props do not take is a compile error in the emitted file.
    const wrong = structuredClone(TEAM)
    ;(wrong.states ?? [])[0]!.data = { members: [{ id: 1 }] }
    wrong.name = 'WrongView'
    writeFileSync(resolve(EMITTED, 'WrongView.tsx'), await emitScreen(wrong, PROJECT))
    writeFileSync(
      resolve(EMITTED, 'tsconfig.json'),
      `${JSON.stringify(
        {
          extends: '../tsconfig.emit.json',
          include: ['**/*.ts', '**/*.tsx', '../../react-ui/src/css-modules.d.ts'],
        },
        null,
        2,
      )}\n`,
    )
    let output = ''
    try {
      execFileSync('npx', ['tsc', '--noEmit', '-p', resolve(EMITTED, 'tsconfig.json')], {
        cwd: ROOT,
        stdio: 'pipe',
      })
    } catch (error) {
      const failure = error as { stdout?: Buffer; stderr?: Buffer }
      output = `${failure.stdout?.toString() ?? ''}${failure.stderr?.toString() ?? ''}`
    }
    const errors = output.split('\n').filter((line) => /error TS/.test(line))
    expect(errors.filter((line) => line.includes('TeamView.tsx'))).toEqual([])
    expect(errors.some((line) => line.includes('WrongView.tsx'))).toBe(true)
    expect(errors.every((line) => line.includes('WrongView.tsx'))).toBe(true)
  }, 300_000)

  it('emits a Vue component its compiler reads, its states in a script of their own', async () => {
    const code = await emitFor(TEAM, 'vue', PROJECT)
    const { descriptor, errors } = parse(code, { filename: 'TeamView.vue' })
    expect(errors).toEqual([])
    expect(descriptor.script?.content).toContain('export const TeamViewStates')
    const script = compileScript(descriptor, { id: 'team' })
    const template = compileTemplate({
      source: descriptor.template?.content ?? '',
      filename: 'TeamView.vue',
      id: 'team',
      compilerOptions: { bindingMetadata: script.bindings, expressionPlugins: ['typescript'] },
    })
    expect(template.errors).toEqual([])
  })

  it('emits an Angular module its compiler reads, its states’ data included', async () => {
    const vocabulary = resolve(ROOT, 'packages/angular-ui')
    const project = resolve(EMITTED, 'angular')
    mkdirSync(project, { recursive: true })
    writeFileSync(resolve(project, 'members.ts'), MEMBERS_MODULE)
    const files: Record<string, ScreenSpec> = { TeamView: TEAM }
    const wrong = structuredClone(TEAM)
    ;(wrong.states ?? [])[0]!.data = { members: [{ id: 1 }] }
    wrong.name = 'WrongView'
    files['WrongView'] = wrong
    for (const [name, spec] of Object.entries(files)) {
      writeFileSync(
        resolve(project, `${name}.view.ts`),
        await emitScreen(spec, { framework: 'angular', registry, ...PROJECT }),
      )
    }
    writeFileSync(
      resolve(project, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2023', 'DOM', 'DOM.Iterable'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          isolatedModules: true,
          verbatimModuleSyntax: true,
          types: [],
          paths: {
            '@polymorph/angular-ui': [resolve(vocabulary, 'src/index.ts')],
            '*': [resolve(vocabulary, 'node_modules/*')],
          },
        },
        angularCompilerOptions: { strictTemplates: true },
        files: [
          'TeamView.view.ts',
          'WrongView.view.ts',
          resolve(vocabulary, 'src/css-modules.d.ts'),
        ],
      }),
    )
    const result = spawnSync(
      resolve(vocabulary, 'node_modules/.bin/ngc'),
      ['-p', resolve(project, 'tsconfig.json')],
      { cwd: project, encoding: 'utf8' },
    )
    const errors = stripVTControlCharacters(`${result.stdout}${result.stderr}`)
      .split('\n')
      .filter((line) => / - error /.test(line))
    expect(errors.filter((line) => line.includes('TeamView'))).toEqual([])
    expect(errors.some((line) => line.includes('WrongView'))).toBe(true)
    expect(errors.every((line) => line.includes('WrongView'))).toBe(true)
  }, 300_000)

  it('emits a Svelte component its compiler reads, its states in the module script', async () => {
    const code = await emitFor(TEAM, 'svelte', PROJECT)
    expect(code).toMatch(
      /<script module lang="ts">[\s\S]*export const TeamViewStates[\s\S]*<\/script>/,
    )
    const out = compile(code, { filename: 'TeamView.svelte', generate: 'client' })
    expect(out.warnings.map((warning) => warning.message)).toEqual([])
  })

  it('writes no states and no pairing for a screen that has neither', async () => {
    const { states: _states, theme: _theme, ...plain } = lowerScreen(TEAM, PROJECT)
    for (const framework of WEB) {
      const code = await emitFor(plain as ScreenSpec, framework)
      expect(code).not.toContain('States')
      expect(code).not.toContain('The screen wears')
    }
  })
})

describe('a native screen a design project wrote', () => {
  const native = (platform: 'ios' | 'android'): ScreenSpec => ({
    spec: 'polymorph-screen/1',
    id: 'scr_notes001',
    name: 'NotesView',
    purpose: 'A note, with a hint while it is empty.',
    platform,
    theme: { system: 'plain', palette: 'zinc' },
    inputs: [{ name: 'note', type: 'string' }],
    states: [
      { id: 'st_empty001', name: 'Empty', data: { note: '' } },
      { id: 'st_written1', name: 'Written', data: { note: 'Buy bread.' } },
    ],
    root: {
      id: 'n_page0001',
      component: 'SettingsPage',
      props: { title: 'Notes' },
      children: [
        { $block: 'blk_hint0001', id: 'n_place001' },
        { id: 'n_note0001', component: 'Text', states: ['st_written1'], children: [{ $: 'note' }] },
      ],
    },
  })
  const blocks = {
    blk_hint0001: {
      root: {
        id: 'n_hint0001',
        component: 'Text',
        states: ['st_empty001'],
        children: ['Nothing yet.'],
      },
    },
  }

  for (const platform of ['ios', 'android'] as const) {
    it(`emits for ${platform} as its lowered spec does, with the pairing and no states`, async () => {
      const spec = native(platform)
      const options = { native: readNativePackage(ROOT, platform) }
      expect(validateSpec(registry, spec, options).faults).toEqual([])
      const lowered = lowerScreen(spec, { blocks })
      expect(validateSpec(registry, lowered, options).faults).toEqual([])
      const code = await emitScreen(spec, { ...options, blocks })
      // The header is line comments wrapped to a width, so its sentences are read unwrapped.
      expect(code.replace(/\s*\n\/\/\s*/g, ' ')).toContain(PAIRING)
      expect(code).not.toContain('NotesViewStates')
      const plain = await emitScreen(lowered, options)
      // The header is wrapped to its width, so the two are compared without it.
      const body = (text: string) => text.slice(text.search(/\n(import|package) /))
      expect(body(code)).toBe(body(plain))
    })
  }
})

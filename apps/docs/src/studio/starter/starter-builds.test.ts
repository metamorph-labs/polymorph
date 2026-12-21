import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import type { Project, Screen } from '@polymorph/project'
import { loadRegistry } from '@polymorph/registry'
import { emitScreen, type EmitOptions, type ScreenSpec } from '@polymorph/spec'
import { compile } from 'svelte/compiler'
import ts from 'typescript'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { emitOptionsOf, specOf } from '../handoff/emit'
import { loadStarter } from './starter'

/**
 * The starter project as Handoff hands it to a developer, built: every screen is emitted for
 * each web framework from the same input Studio's engine is given (`../handoff/emit.ts`), and the
 * files compile. React and Solid files are typechecked against their vocabularies' source, the
 * Vue and Svelte files pass their frameworks' compilers, and the Angular files pass `ngc` with
 * strict templates. A screen that emits and passes the red rules (`starter.test.ts`) but does not
 * compile would reach a developer broken, so this law holds the last step.
 */

const ROOT = resolve(import.meta.dirname, '../../../../..')
const registry = loadRegistry(ROOT)
const EMITTED = resolve(import.meta.dirname, '.emitted-starter')

const project: Project = await loadStarter()
const screens: Screen[] = project.manifest.screens.map((id) => project.screens[id] as Screen)
const options = emitOptionsOf(project) as unknown as EmitOptions

const emit = (screen: Screen, framework: NonNullable<EmitOptions['framework']>) =>
  emitScreen(specOf(screen) as ScreenSpec, { ...options, framework, registry })

afterAll(() => {
  rmSync(EMITTED, { recursive: true, force: true })
})

/**
 * The errors TypeScript reports in each file, checked as TSX against a vocabulary's source. The
 * files are virtual, placed beside this law so the repository's packages resolve.
 */
function typeErrors(
  files: Record<string, string>,
  jsx: { jsxImportSource?: string; vocabulary: string; module: string },
): Record<string, string[]> {
  const at = (name: string) => join(EMITTED, `${name}.tsx`)
  const virtual = new Map(Object.entries(files).map(([name, code]) => [at(name), code] as const))
  const compilerOptions: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: jsx.jsxImportSource === undefined ? ts.JsxEmit.ReactJSX : ts.JsxEmit.Preserve,
    ...(jsx.jsxImportSource === undefined ? {} : { jsxImportSource: jsx.jsxImportSource }),
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: [],
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    isolatedModules: true,
    verbatimModuleSyntax: true,
    paths: { [jsx.module]: [resolve(ROOT, `packages/${jsx.vocabulary}/src/index.ts`)] },
  }
  const host = ts.createCompilerHost(compilerOptions)
  const read = host.readFile.bind(host)
  const exists = host.fileExists.bind(host)
  const source = host.getSourceFile.bind(host)
  host.readFile = (file) => virtual.get(file) ?? read(file)
  host.fileExists = (file) => virtual.has(file) || exists(file)
  host.getSourceFile = (file, language, ...rest) => {
    const text = virtual.get(file)
    return text === undefined
      ? source(file, language, ...rest)
      : ts.createSourceFile(file, text, language, true, ts.ScriptKind.TSX)
  }
  const program = ts.createProgram(
    [...virtual.keys(), resolve(ROOT, `packages/${jsx.vocabulary}/src/css-modules.d.ts`)],
    compilerOptions,
    host,
  )
  return Object.fromEntries(
    Object.keys(files).map((name) => {
      const file = program.getSourceFile(at(name))
      if (file === undefined) return [name, ['TypeScript did not read the file.']]
      const diagnostics = ts.getPreEmitDiagnostics(program, file)
      return [
        name,
        diagnostics.map((diagnostic) => {
          const line =
            diagnostic.start === undefined || diagnostic.file === undefined
              ? ''
              : `${String(diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1)}: `
          return `${line}${ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')}`
        }),
      ]
    }),
  )
}

describe('the starter project, handed off', () => {
  const react: Record<string, string> = {}
  const solid: Record<string, string> = {}
  let reactErrors: Record<string, string[]> = {}
  let solidErrors: Record<string, string[]> = {}

  beforeAll(async () => {
    for (const screen of screens) {
      react[screen.name] = await emit(screen, 'react')
      solid[screen.name] = await emit(screen, 'solid')
    }
    reactErrors = typeErrors(react, { vocabulary: 'react-ui', module: '@polymorph/react-ui' })
    solidErrors = typeErrors(solid, {
      jsxImportSource: 'solid-js',
      vocabulary: 'solid-ui',
      module: '@polymorph/solid-ui',
    })
  }, 300_000)

  it.each(screens.map((screen) => screen.name))('%s typechecks in React', (name) => {
    expect(reactErrors[name]).toEqual([])
  })

  it.each(screens.map((screen) => screen.name))('%s typechecks in Solid', (name) => {
    expect(solidErrors[name]).toEqual([])
  })

  it.each(screens.map((screen) => [screen.name, screen] as const))(
    '%s compiles in Vue',
    { timeout: 60_000 },
    async (name, screen) => {
      const code = await emit(screen, 'vue')
      const { descriptor, errors } = parse(code, { filename: `${name}.vue` })
      expect(errors).toEqual([])
      const script = compileScript(descriptor, { id: name })
      const template = compileTemplate({
        source: descriptor.template?.content ?? '',
        filename: `${name}.vue`,
        id: name,
        compilerOptions: { bindingMetadata: script.bindings, expressionPlugins: ['typescript'] },
      })
      expect(template.errors).toEqual([])
    },
  )

  it.each(screens.map((screen) => [screen.name, screen] as const))(
    '%s compiles in Svelte',
    { timeout: 60_000 },
    async (name, screen) => {
      const code = await emit(screen, 'svelte')
      const out = compile(code, { filename: `${name}.svelte`, generate: 'client' })
      expect(out.warnings.map((warning) => warning.message)).toEqual([])
    },
  )

  it('compiles in Angular with strict templates', { timeout: 300_000 }, async () => {
    const vocabulary = resolve(ROOT, 'packages/angular-ui')
    const folder = resolve(EMITTED, 'angular')
    mkdirSync(folder, { recursive: true })
    for (const screen of screens) {
      writeFileSync(resolve(folder, `${screen.name}.view.ts`), await emit(screen, 'angular'))
    }
    writeFileSync(
      resolve(folder, 'tsconfig.json'),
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
          ...screens.map((screen) => `${screen.name}.view.ts`),
          resolve(vocabulary, 'src/css-modules.d.ts'),
        ],
      }),
    )
    const result = spawnSync(
      resolve(vocabulary, 'node_modules/.bin/ngc'),
      ['-p', resolve(folder, 'tsconfig.json')],
      { cwd: folder, encoding: 'utf8' },
    )
    expect(result.error).toBeUndefined()
    const errors = stripVTControlCharacters(`${result.stdout}${result.stderr}`)
      .split('\n')
      .filter((line) => / - error /.test(line))
    expect(errors).toEqual([])
    expect(result.status).toBe(0)
  })
})

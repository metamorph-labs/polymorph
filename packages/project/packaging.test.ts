import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

import ts from 'typescript'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { buildProject, lockProjectDist } from './dist-lock'

/**
 * The packaging laws of `@polymorph/project`: checks on the manifest and on the real build.
 *
 * The workspace consumes source, and every other test runs against source, so a fault here shows
 * only in a host's install: an export the build did not write, a module that still imports
 * `@polymorph/theme`, `@polymorph/spec` or `@polymorph/registry` (none is published), a dependency the manifest does not declare, or
 * declarations that leave a type `any`. It runs the build itself and holds the lock over `dist/`
 * from the build to its last read. It lives at the package root, in the `logic` project, because
 * it reads files on disk.
 */

const PACKAGE = import.meta.dirname
const ROOT = resolve(PACKAGE, '../..')
const DIST = resolve(PACKAGE, 'dist')

const manifest = JSON.parse(readFileSync(resolve(PACKAGE, 'package.json'), 'utf8')) as {
  exports: Record<string, string>
  files: string[]
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  peerDependencies?: Record<string, string>
  sideEffects: unknown
  publishConfig: { types: string; exports: Record<string, Record<string, string>> }
}

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? filesUnder(path) : [path]
  })
}

/** Every specifier a built module imports, statically or dynamically. */
function importsOf(path: string): string[] {
  const source = readFileSync(path, 'utf8')
  return [
    ...source.matchAll(/^(?:import|export)\b[^;'"]*?["']([^"']+)["']/gm),
    ...source.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g),
  ].map((match) => match[1] as string)
}

describe('the manifest', () => {
  it('publishes every workspace entry, and no other', () => {
    expect(Object.keys(manifest.publishConfig.exports).sort()).toEqual(
      Object.keys(manifest.exports).sort(),
    )
    for (const target of Object.values(manifest.publishConfig.exports)) {
      expect(Object.keys(target)).toEqual(['types', 'import'])
    }
    // A registry's page reads only the top-level `types`.
    expect(manifest.publishConfig.types).toBe(manifest.publishConfig.exports['.']?.['types'])
  })

  it('has no side effects, so a bundler drops every module a host does not import', () => {
    expect(manifest.sideEffects).toBe(false)
  })

  it('depends on what the inlined theme engine imports, and names what it inlines as bundled', () => {
    // The publish step drops `@polymorph/theme`, which it names as `bundled`, and keeps the rest.
    // The spec and the registry, which the build inlines too, are development dependencies.
    expect(Object.keys(manifest.dependencies).sort()).toEqual(['@polymorph/theme', 'culori', 'zod'])
    const theme = JSON.parse(
      readFileSync(resolve(ROOT, 'packages/theme/package.json'), 'utf8'),
    ) as { dependencies: Record<string, string> }
    expect(manifest.dependencies['culori']).toBe(theme.dependencies['culori'])
    expect(manifest.dependencies['zod']).toBe(theme.dependencies['zod'])
    expect(manifest.peerDependencies).toBeUndefined()
    const script = readFileSync(resolve(ROOT, 'scripts/publish-packages.mjs'), 'utf8')
    expect(script).toContain(
      "dir: 'packages/project',\n    bundled: ['@polymorph/theme', '@polymorph/registry', '@polymorph/spec'],",
    )
    expect(Object.keys(manifest.devDependencies)).toEqual(
      expect.arrayContaining(['@polymorph/registry', '@polymorph/spec']),
    )
  })

  it('ships its build, the format’s JSON Schemas, its readme and its changelog', () => {
    expect(manifest.files).toEqual(['dist', 'schema', 'README.md', 'CHANGELOG.md'])
    for (const file of ['README.md', 'CHANGELOG.md', 'schema/project.schema.json']) {
      expect(existsSync(resolve(PACKAGE, file)), file).toBe(true)
    }
  })
})

describe('the published build', () => {
  let release: (() => void) | undefined

  beforeAll(async () => {
    release = await lockProjectDist('packages/project/packaging.test.ts')
    buildProject()
  }, 600_000)

  afterAll(() => release?.())

  const modules = () =>
    filesUnder(DIST).filter(
      (path) => path.endsWith('.js') && !relative(DIST, path).startsWith('types'),
    )

  it('writes every file an entry points at', () => {
    for (const [entry, target] of Object.entries(manifest.publishConfig.exports)) {
      for (const file of Object.values(target)) {
        expect(existsSync(resolve(PACKAGE, file)), `${entry} → ${file}`).toBe(true)
      }
    }
  })

  it('imports only its declared dependencies', () => {
    for (const path of modules()) {
      const bare = importsOf(path)
        .filter((specifier) => !specifier.startsWith('.'))
        .map((specifier) => specifier.split('/')[0] as string)
      expect(
        bare.filter((name) => name !== 'culori' && name !== 'zod'),
        relative(DIST, path),
      ).toEqual([])
    }
  })

  it('runs in plain Node, from the built files', () => {
    const probe = `
      import { readFileSync } from 'node:fs'
      const root = await import('./dist/index.js')
      const propose = await import('./dist/propose.js')
      const { checkProject, fromFiles, toFiles, bundle, unbundle } = root
      const registry = JSON.parse(readFileSync(${JSON.stringify(resolve(ROOT, 'registry/registry.json'))}, 'utf8'))
      const answer = propose.proposeTheme(registry.theme, { intent: 'calmer, zesty, for Ledger' })
      const manifest = { format: root.PROJECT_FORMAT, polymorph: '1.0.30', name: 'Probe', main: { system: 'plain', palette: 'neutral' }, screens: [], blocks: [] }
      const files = new Map([
        ['project.json', JSON.stringify(manifest)],
        ['systems/plain.json', readFileSync(${JSON.stringify(resolve(ROOT, 'design/systems/plain.json'))}, 'utf8')],
        ['palettes/neutral.json', readFileSync(${JSON.stringify(resolve(ROOT, 'design/palettes/neutral.json'))}, 'utf8')],
      ])
      const read = fromFiles(unbundle(bundle(files)).files, registry)
      const ctx = { registry }
      const step = 'project' in read
        ? root.perform(read.project, root.createHistory(), [{ type: 'project.rename', name: 'Renamed' }], { label: 'Rename' }, ctx)
        : read
      const back = step.ok ? root.undo(step.project, step.history, ctx) : step
      console.log(JSON.stringify({
        format: root.PROJECT_FORMAT,
        read: 'project' in read && checkProject(read.project, registry).project !== undefined,
        files: 'project' in read ? [...toFiles(read.project).keys()] : read.faults,
        renamed: step.ok ? [step.project.manifest.name, back.ok && back.project.manifest.name] : step.faults,
        readable: 'project' in read && root.readability(read.project, read.project.manifest.main, registry).lawful,
        same: root.proposeTheme === propose.proposeTheme,
        lawful: answer.lawful,
        words: answer.words.map((word) => [word.text, word.reading]),
      }))
    `
    const out = execFileSync('node', ['--input-type=module', '-e', probe], {
      cwd: PACKAGE,
      stdio: 'pipe',
    })
      .toString()
      .trim()
    expect(JSON.parse(out)).toEqual({
      format: 'polymorph-project/1',
      read: true,
      files: [
        'project.json',
        'systems/plain.json',
        'palettes/neutral.json',
        'assets/assets.json',
        'canvas.json',
        'comments.json',
      ],
      renamed: ['Renamed', 'Probe'],
      readable: true,
      same: true,
      lawful: true,
      words: [
        ['calmer', 'read'],
        ['zesty', 'unknown'],
        ['for Ledger', 'name'],
      ],
    })
  }, 30_000)

  it('carries the declarations of the modules it inlines', () => {
    expect(readdirSync(resolve(DIST, 'types/_internal')).sort()).toEqual([
      'registry',
      'spec',
      'theme',
    ])
  })

  /** As a strict consumer's compiler reads them: no `skipLibCheck`, no node. */
  it('has declarations a strict consumer reads with its dependencies installed', () => {
    const entries = Object.values(manifest.publishConfig.exports).map((target) =>
      resolve(PACKAGE, target['types'] as string),
    )
    const program = ts.createProgram(entries, {
      strict: true,
      skipLibCheck: false,
      noEmit: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      // The theme engine's runtime is typed against the DOM, as the engine's published types are.
      lib: ['lib.es2023.d.ts', 'lib.dom.d.ts'],
      types: [],
    })
    const own = (fileName: string) => fileName.startsWith(`${DIST}/`)
    expect(program.getSourceFiles().filter(({ fileName }) => own(fileName)).length).toBeGreaterThan(
      3,
    )
    const faults = ts
      .getPreEmitDiagnostics(program)
      .filter(({ file }) => file === undefined || own(file.fileName))
      .map(({ code, file, messageText }) => {
        const where = file === undefined ? '' : `${relative(PACKAGE, file.fileName)}: `
        return `${where}TS${code} ${ts.flattenDiagnosticMessageText(messageText, ' ')}`
      })
    expect(faults).toEqual([])
  }, 60_000)
})

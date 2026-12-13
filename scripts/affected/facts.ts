import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createJiti } from 'jiti'

import { projects as typecheckProjects } from '../typecheck.mjs'
import { PACKAGE_BUILDS } from '../build-packages/steps.ts'
import { ALWAYS_IN_PROJECT, WHOLE_PROJECT } from './always-in-project.ts'
import { HEAVY_LOGIC } from './heavy-logic.ts'
import { projectOf } from './plan.ts'
import type { Engine, Facts, Loose, VitestProject, WorkspacePackage } from './plan.ts'

/**
 * The facts of the tree the planner reads, each from the file that owns it: the packages and their
 * edges from the manifests, the test projects from `vitest.config.ts`, the typecheck projects from
 * `scripts/typecheck.mjs`, the gate's steps and the packages' build order from `package.json`, the
 * size fixtures from `scripts/size/budgets.json` and what the Next.js gate installs from
 * `scripts/next-app/package.json`. Nothing here is a copy of a list another file holds. The two
 * tables of what tests read (`heavy-logic.ts`, `always-in-project.ts`) are read as they are.
 */

interface Manifest {
  name?: string
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T

const toPosix = (path: string) => path.split('\\').join('/')

/** The workspace's package directories, from the globs in `pnpm-workspace.yaml`. */
export function workspaceDirs(root: string): string[] {
  const yaml = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8')
  const block = /^packages:\n((?:[ \t]+-[^\n]*\n?)+)/m.exec(yaml)?.[1] ?? ''
  const globs = [...block.matchAll(/-\s*['"]?([^'"\n]+?)['"]?\s*$/gm)].map(
    (match) => match[1] ?? '',
  )
  return globs.flatMap((glob) => {
    if (!glob.endsWith('/*')) return existsSync(join(root, glob, 'package.json')) ? [glob] : []
    const parent = glob.slice(0, -2)
    return readdirSync(join(root, parent), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `${parent}/${entry.name}`)
      .filter((dir) => existsSync(join(root, dir, 'package.json')))
      .sort()
  })
}

/** Lines `git grep` prints, or none when nothing matches. */
function grep(root: string, args: string[]): string[] {
  try {
    return execFileSync('git', ['grep', '-I', ...args], { cwd: root, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean)
  } catch {
    return []
  }
}

/**
 * Each source file's workspace imports, by file: `from '@polymorph/x'` or `import('@polymorph/x')`.
 * An import of a package's `testing` entry is a test's, and is left out.
 */
function workspaceImports(root: string, pathspecs: string[]): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>()
  for (const line of grep(root, [
    '-o',
    '-E',
    "(from |import\\()'@polymorph/[a-z-]+[^']*'",
    '--',
    ...pathspecs,
  ])) {
    const separator = line.indexOf(':')
    const file = line.slice(0, separator)
    const specifier = line.slice(separator + 1)
    if (/\/testing'$/.test(specifier)) continue
    const name = /@polymorph\/[a-z-]+/.exec(specifier)?.[0]
    if (name === undefined) continue
    found.set(file, new Set([...(found.get(file) ?? []), name]))
  }
  return found
}

/** A source file only tests read: a test, a states fixture, a fixture, a test helper or setup. */
const TEST_ONLY =
  /\.(test|states)\.[cm]?[jt]sx?$|\/fixtures\/|\/testing(\.ts$|\/)|test-setup\.ts$|\/conformance\//

export function readPackages(root: string): WorkspacePackage[] {
  const dirs = workspaceDirs(root)
  const manifests = dirs.map((dir) => ({
    dir,
    manifest: readJson<Manifest>(join(root, dir, 'package.json')),
  }))
  const names = new Set(manifests.map(({ manifest }) => manifest.name))
  const workspace = (block: Record<string, string> | undefined) =>
    Object.keys(block ?? {})
      .filter((name) => names.has(name))
      .sort()
  const imports = workspaceImports(
    root,
    dirs.map((dir) => `${dir}/src`),
  )
  return manifests.map(({ dir, manifest }) => {
    const runtime = [
      ...new Set([...workspace(manifest.dependencies), ...workspace(manifest.peerDependencies)]),
    ].sort()
    const development = workspace(manifest.devDependencies).filter(
      (name) => !runtime.includes(name),
    )
    // A development dependency the package's own source imports is bundled into its build: the
    // screen's registry and spec, the tools' CLI and server, the Angular members' recipes.
    const bundled = development.filter((name) =>
      [...imports].some(
        ([file, used]) => file.startsWith(`${dir}/src/`) && !TEST_ONLY.test(file) && used.has(name),
      ),
    )
    return { dir, name: manifest.name ?? dir, runtime, development, bundled }
  })
}

interface ConfigProject {
  root?: string
  test?: {
    name?: string
    dir?: string
    include?: string[]
    exclude?: string[]
    browser?: { enabled?: boolean; instances?: { browser?: string }[] }
    setupFiles?: string | string[]
  }
}

/** Vitest's own exclusion, which a project without one of its own keeps. */
const DEFAULT_EXCLUDE = ['**/node_modules/**', '**/.git/**']

/**
 * Every test project, the Firefox and WebKit twins included, as `vitest.config.ts` declares them.
 * The config is loaded with `PM_BROWSER_MATRIX=1`, which adds the twins.
 */
export async function readVitestConfig(root: string): Promise<VitestProject[]> {
  const before = process.env.PM_BROWSER_MATRIX
  process.env.PM_BROWSER_MATRIX = '1'
  try {
    // The facts are of the whole `logic` project. Inside a half's own run (`PM_LOGIC_HALF`) the
    // configuration would be that half's, so it is read with the variable unset.
    const half = process.env.PM_LOGIC_HALF
    delete process.env.PM_LOGIC_HALF
    const jiti = createJiti(join(root, 'package.json'), { moduleCache: false })
    let loaded: { default?: unknown }
    try {
      loaded = await jiti.import<{ default?: unknown }>(join(root, 'vitest.config.ts'))
    } finally {
      if (half !== undefined) process.env.PM_LOGIC_HALF = half
    }
    let config = (loaded as { default?: unknown }).default ?? loaded
    if (typeof config === 'function') config = await config({ mode: 'test', command: 'serve' })
    const { projects: entries } = (config as { test: { projects: ConfigProject[] } }).test
    return entries.map((entry) => {
      const test = entry.test ?? {}
      const name = test.name ?? ''
      const browser = test.browser?.enabled === true
      const engine = (
        browser ? (test.browser?.instances?.[0]?.browser ?? 'chromium') : 'node'
      ) as Engine
      const projectRoot =
        entry.root === undefined ? '.' : toPosix(relative(root, entry.root)) || '.'
      const dir = test.dir === undefined ? projectRoot : toPosix(relative(root, test.dir)) || '.'
      const setupFiles = test.setupFiles ?? []
      const setup = (Array.isArray(setupFiles) ? setupFiles : [setupFiles]).map((file) =>
        toPosix(relative(root, resolve(root, projectRoot, file))),
      )
      const suffix = `-${engine}`
      return {
        name,
        engine,
        base:
          (engine === 'firefox' || engine === 'webkit') && name.endsWith(suffix)
            ? name.slice(0, -suffix.length)
            : name,
        root: projectRoot,
        dir,
        include: test.include ?? [],
        exclude: test.exclude ?? DEFAULT_EXCLUDE,
        setup,
      }
    })
  } finally {
    if (before === undefined) delete process.env.PM_BROWSER_MATRIX
    else process.env.PM_BROWSER_MATRIX = before
  }
}

/** The packages `build:packages` builds (`scripts/build-packages/steps.ts`), in its order. */
export function packageBuilds(): string[] {
  return PACKAGE_BUILDS.map((build) => build.name)
}

/**
 * The packages the Astro gate builds before it assembles the site (`PACKAGES` in
 * `scripts/gate-astro.mjs`), which `--no-build` reads from their `dist`.
 */
export function astroBuilds(script: string): string[] {
  const list = /^const PACKAGES = \[([^\]]*)\]/m.exec(script)?.[1] ?? ''
  return [...list.matchAll(/'([\w-]+)'/g)].map((match) => `@polymorph/${match[1] ?? ''}`)
}

/**
 * The commands of the `gate` script, in order. Its last command records the pass for
 * `publish:packages` (`scripts/gate-record.mjs`); it checks nothing, so it is not a step.
 */
export function gateSteps(scripts: Record<string, string>): string[] {
  return (scripts.gate ?? '')
    .split('&&')
    .map((step) => step.trim())
    .filter((step) => step !== 'node scripts/gate-record.mjs')
}

/**
 * The directories a typecheck project checks that are not workspace packages, with the workspace
 * packages their files import, by name or by a path into `packages/`.
 */
function readLoose(root: string, packages: WorkspacePackage[]): Loose[] {
  const byDir = new Map(packages.map((entry) => [entry.dir, entry.name]))
  // The root tsconfig holds comments, so its `include` list is read by its shape.
  const rootInclude = /"include"\s*:\s*\[([^\]]*)\]/.exec(
    readFileSync(join(root, 'tsconfig.json'), 'utf8'),
  )?.[1]
  const rootConfig = [...(rootInclude ?? '').matchAll(/"([^"]+)"/g)].map((match) => match[1] ?? '')
  const loose: { dir: string; pathspecs: string[] }[] = [
    { dir: '.', pathspecs: rootConfig },
    { dir: 'eval', pathspecs: ['eval'] },
    { dir: 'scripts', pathspecs: ['scripts', ':!scripts/next-app', ':!scripts/size'] },
  ]
  return loose.map(({ dir, pathspecs }) => {
    const imports = new Set<string>()
    for (const used of workspaceImports(root, pathspecs).values()) {
      for (const name of used) imports.add(name)
    }
    for (const line of grep(root, ['-o', '-h', '-E', 'packages/[a-z-]+/', '--', ...pathspecs])) {
      const name = byDir.get(line.replace(/\/$/, ''))
      if (name !== undefined) imports.add(name)
    }
    return {
      dir,
      imports: [...imports].filter((name) => packages.some((entry) => entry.name === name)).sort(),
    }
  })
}

/**
 * Each `fixtures/` directory a test imports from, onto the test files that do. A test names a
 * fixture by a relative path, so the path is resolved from the test's own directory.
 */
function readFixtureReaders(root: string): Record<string, string[]> {
  const readers: Record<string, string[]> = {}
  const lines = grep(root, [
    '-o',
    '-E',
    "from '\\.[^']*/fixtures/",
    '--',
    '*.test.ts',
    '*.test.tsx',
  ])
  for (const line of lines) {
    const separator = line.indexOf(':')
    const file = line.slice(0, separator)
    const specifier = line.slice(separator + 1).replace(/^from '/, '')
    const fixtures = posix.normalize(posix.join(posix.dirname(file), specifier)).replace(/\/$/, '')
    readers[fixtures] = [...new Set([...(readers[fixtures] ?? []), file])].sort()
  }
  return readers
}

/**
 * The test files of the `logic` project: every file git tracks or would track that its patterns
 * take, and that is on disk.
 */
function readLogicFiles(root: string, projects: VitestProject[]): string[] {
  const logic = projects.filter((project) => project.name === 'logic')
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\n')
    .filter((path) => path.endsWith('.test.ts') || path.endsWith('.test.tsx'))
    .filter((path) => projectOf(path, logic) !== undefined && existsSync(join(root, path)))
    .sort()
}

/**
 * Each stylesheet another one composes from (`composes: x from './y.module.css'`) or imports, onto
 * the stylesheets that do.
 */
export function readComposedBy(root: string): Record<string, string[]> {
  const composedBy: Record<string, string[]> = {}
  const lines = grep(root, [
    '-o',
    '-E',
    '(composes:[^;]* from|@import) +[\'"][.][^\'"]+[\'"]',
    '--',
    '*.css',
  ])
  for (const line of lines) {
    const separator = line.indexOf(':')
    const file = line.slice(0, separator)
    const target = /['"]([^'"]+)['"]/.exec(line.slice(separator + 1))?.[1]
    if (target === undefined) continue
    const path = posix.normalize(posix.join(posix.dirname(file), target))
    composedBy[path] = [...new Set([...(composedBy[path] ?? []), file])].sort()
  }
  return composedBy
}

/** The workspace packages each size fixture imports, by the fixture's file name. */
function readSizeImports(root: string): Record<string, string[]> {
  const imports: Record<string, string[]> = {}
  for (const [file, used] of workspaceImports(root, ['scripts/size'])) {
    const fixture = /^scripts\/size\/([\w-]+)\.[a-z]+$/.exec(file)?.[1]
    if (fixture !== undefined) imports[fixture] = [...used].sort()
  }
  return imports
}

export async function readFacts(root: string): Promise<Facts> {
  const manifest = readJson<Manifest>(join(root, 'package.json'))
  const scripts = manifest.scripts ?? {}
  const packages = readPackages(root)
  const projects = await readVitestConfig(root)
  const next = readJson<Manifest>(join(root, 'scripts', 'next-app', 'package.json'))
  const nextPackages = [
    ...Object.keys(next.dependencies ?? {}),
    ...Object.keys(next.devDependencies ?? {}),
  ].filter((name) => packages.some((entry) => entry.name === name))
  const astro = readJson<Manifest>(join(root, 'scripts', 'astro-app', 'package.json'))
  const astroPackages = [
    ...new Set([
      ...Object.keys(astro.dependencies ?? {}),
      ...Object.keys(astro.devDependencies ?? {}),
      ...astroBuilds(readFileSync(join(root, 'scripts', 'gate-astro.mjs'), 'utf8')),
    ]),
  ]
    .filter((name) => packages.some((entry) => entry.name === name))
    .sort()
  return {
    packages,
    vitest: projects,
    typecheck: [...(typecheckProjects as string[])],
    packageBuilds: packageBuilds(),
    buildAfter: Object.fromEntries(PACKAGE_BUILDS.map((build) => [build.name, build.after])),
    sizeImports: readSizeImports(root),
    sizeFixtures: Object.keys(
      readJson<Record<string, unknown>>(join(root, 'scripts', 'size', 'budgets.json')),
    ),
    gateSteps: gateSteps(scripts),
    scripts,
    nextPackages,
    astroPackages,
    loose: readLoose(root, packages),
    fixtureReaders: readFixtureReaders(root),
    logicFiles: readLogicFiles(root, projects),
    heavyLogic: HEAVY_LOGIC,
    alwaysInProject: ALWAYS_IN_PROJECT,
    wholeProject: WHOLE_PROJECT,
    composedBy: readComposedBy(root),
  }
}

/** The repository's root, from this file's place in it. */
export const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))))

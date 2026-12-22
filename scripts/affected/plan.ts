import { matchesGlob, posix } from 'node:path'

import type { AlwaysEntry, WholeEntry } from './always-in-project.ts'
import type { HeavyLogicTest } from './heavy-logic.ts'

/**
 * The plan of `pnpm gate:affected`: which steps of the full gate a change can reach.
 *
 * `plan(changes, facts)` is pure. It takes the changed paths and the facts of the tree
 * (`facts.ts` reads them) and returns what to run, with a reason for every step it runs or
 * leaves out. A step runs unless the plan can show that nothing it reads changed. A path no rule
 * names runs the whole gate.
 *
 * Reach follows the workspace's manifests. A changed file of a package changes that package. A
 * package that imports a changed package at run time (`dependencies`, `peerDependencies`) changes
 * too, and so on down the graph. A package that names a changed package only in its
 * `devDependencies` has its tests and its build read it, so its tests and typecheck run, but what
 * imports it does not change. A development dependency a package's own source imports, not only
 * its tests, is bundled into its build (the screen's registry and spec, the tools' CLI and server,
 * the Angular members' recipes), so that edge carries a change of source too. A test file changes
 * only the project that runs it, and a fixture only the tests that import it.
 *
 * Files outside the packages are mapped onto the packages that read them (`design/` onto the
 * theme, the engine and the registry; `docs/` onto the docs site) or onto the steps they govern
 * (`scripts/size.mjs` onto the size budgets). Such a file changes what the package reads, not the
 * modules another package bundles from it, so it does not cross a bundling edge. The root
 * manifests, the lockfile and the shared compiler and test configuration govern everything, and so
 * does a path no rule names.
 *
 * The `logic` project runs every file but the slow ones `heavy-logic.ts` lists, each of which runs
 * only when something it reads changed. A browser project a change reaches through modules its
 * tests import runs the test files vitest relates to the changed files, and the ones
 * `always-in-project.ts` lists; a change vitest cannot follow runs it whole. Coverage is measured
 * by the full gate only.
 */

export type Status = 'A' | 'M' | 'D'

export interface Change {
  /** Repository-relative, with forward slashes. */
  path: string
  /** Added, modified or deleted. A rename is a deletion and an addition. */
  status: Status
  /**
   * For the root `package.json` when nothing in it changed but its `scripts`: the names of the
   * scripts that changed, were added or were removed. The `gate` script is named only when the
   * steps it runs changed (`changes.ts`).
   */
  scripts?: string[]
}

export interface WorkspacePackage {
  /** Repository-relative: `packages/engine`, `apps/mail`. */
  dir: string
  name: string
  /** The workspace packages it imports at run time: `dependencies` and `peerDependencies`. */
  runtime: string[]
  /** The workspace packages only its tests and its build read: `devDependencies`. */
  development: string[]
  /** The development dependencies its source imports, which its build bundles. */
  bundled: string[]
}

export type Engine = 'node' | 'chromium' | 'firefox' | 'webkit'

export interface VitestProject {
  name: string
  engine: Engine
  /** The Chromium project a Firefox or WebKit twin mirrors, or the project's own name. */
  base: string
  /** Repository-relative: where vitest roots the project and prints its paths from. */
  root: string
  /** Repository-relative: where the include patterns are read from. */
  dir: string
  include: string[]
  exclude: string[]
  /** Its setup files, repository-relative. */
  setup: string[]
}

/** A directory a typecheck project checks that is not a workspace package. */
export interface Loose {
  /** `.` for the configuration files at the root, `eval`, `scripts`. */
  dir: string
  /** The workspace packages its files import. */
  imports: string[]
}

export interface Facts {
  packages: WorkspacePackage[]
  /** Every project, the Firefox and WebKit twins included. */
  vitest: VitestProject[]
  /** The typecheck projects by tsconfig path, in `scripts/typecheck.mjs`'s order. */
  typecheck: string[]
  /** The packages `pnpm build:packages` builds, by name, in its order. */
  packageBuilds: string[]
  /**
   * The builds each build waits for, by name: a build reads their `dist/`, which no manifest
   * says, so a package that is built brings them with it.
   */
  buildAfter: Record<string, readonly string[]>
  /** The fixtures of `pnpm size`, by name. */
  sizeFixtures: string[]
  /** The workspace packages each size fixture imports, by fixture. */
  sizeImports: Record<string, string[]>
  /** The commands of the `gate` script, in order. */
  gateSteps: string[]
  /** The root `package.json`'s scripts, which a change to its `scripts` alone is planned from. */
  scripts?: Record<string, string>
  /** The workspace packages the Next.js gate's application installs, by name. */
  nextPackages: string[]
  /** The workspace packages the Astro gate's site installs and the gate builds, by name. */
  astroPackages: string[]
  loose: Loose[]
  /** Each `fixtures/` directory, onto the test files that import a file in it. */
  fixtureReaders: Record<string, string[]>
  /** The test files of the `logic` project in the tree, repository-relative and sorted. */
  logicFiles: string[]
  /** The slow files of the `logic` project, with what each reads (`heavy-logic.ts`). */
  heavyLogic: readonly HeavyLogicTest[]
  /** By Chromium project, the tests that read files outside the import graph. */
  alwaysInProject: Readonly<Record<string, readonly AlwaysEntry[]>>
  /** The paths whose change runs a browser project whole (`always-in-project.ts`). */
  wholeProject: readonly WholeEntry[]
  /** Each stylesheet another one composes from, onto the stylesheets that do. */
  composedBy: Record<string, string[]>
}

export type Scope = 'all' | string[]

export interface ProjectRun {
  project: string
  /**
   * The whole project, or the named test files. With `related`, the named files run beside the
   * test files vitest relates to the changed ones.
   */
  files: Scope
  /** The changed files whose related test files run: `vitest related <files…>`. */
  related?: string[]
}

export interface Plan {
  /** A file that governs every step changed, so this is the full gate. */
  full: boolean
  typecheck: string[]
  lint: { eslint: Scope; stylelint: Scope; prettier: Scope }
  inventory: boolean
  /**
   * The `logic` project runs whole, or without the slow files nothing they read changed. The
   * browser projects run on Chromium, whole or in part.
   */
  vitest: ProjectRun[]
  /** The `logic` project runs with coverage. Only the full gate measures it. */
  coverage: boolean
  /** The applications `pnpm build` would build, by name. */
  builds: string[]
  stages: {
    site: boolean
    layout: boolean
    /** By name, in `pnpm build:packages`'s order. */
    buildPackages: string[]
    /** The fixtures to measure. */
    size: string[]
    noBuild: boolean
    next: boolean
    astro: boolean
  }
  /** Owed: the runner runs a native gate only when asked. */
  native: { ios: boolean; android: boolean }
  /** The Firefox and WebKit twins of the browser projects the plan runs. */
  engines: { engine: 'firefox' | 'webkit'; projects: ProjectRun[] }[]
  /** `AGENTS.md` asks for `pnpm gate:engines` after this change. */
  enginesOwed: boolean
  /** Why each step runs or is left out, by step: `typecheck`, `vitest:ui`, `stage:site`. */
  reasons: Record<string, string>
}

/** The steps of the full gate, by the command its `gate` script runs. */
export const GATE_STEPS: Record<string, StepKey> = {
  'pnpm typecheck': 'typecheck',
  'pnpm lint': 'lint',
  'pnpm inventory': 'inventory',
  "pnpm test --project '!logic'": 'browser',
  'pnpm test:logic': 'logic',
  'pnpm build': 'builds',
  'pnpm site --no-build': 'site',
  'pnpm layout': 'layout',
  'pnpm build:packages': 'buildPackages',
  'pnpm size': 'size',
  'pnpm gate:no-build --no-build chromium': 'noBuild',
  'pnpm gate:next --no-build': 'next',
  'pnpm gate:astro --no-build': 'astro',
}

export type StepKey =
  | 'typecheck'
  | 'lint'
  | 'inventory'
  | 'browser'
  | 'logic'
  | 'builds'
  | 'site'
  | 'layout'
  | 'buildPackages'
  | 'size'
  | 'noBuild'
  | 'next'
  | 'astro'

/* -------------------------------------------------------------------------- */
/* What one path reaches                                                      */
/* -------------------------------------------------------------------------- */

interface Effect {
  /** Says which rule matched, for the reasons. */
  rule: string
  /** Governs every step. */
  full?: boolean
  /** A file of this workspace package, or of a loose directory. */
  own?: string
  /** The file is a test: it changes only the project that runs it. */
  test?: boolean
  /** The test files that import this file, which run in place of their projects. */
  readBy?: string[]
  /** Workspace packages that read this file as data. */
  inputOf?: string[]
  /** The `logic` project reads it. Every rule but a few says so. */
  logic: boolean
  lintAll?: boolean
  typecheck?: string[]
  typecheckAll?: boolean
  stages?: Partial<Record<'site' | 'layout' | 'noBuild' | 'next' | 'astro' | 'buildPackages', true>>
  /** Fixtures to measure, or every fixture. */
  size?: Scope
  native?: { ios?: boolean; android?: boolean }
  /** `pnpm gate:engines` is owed: a member, a recipe, a foundation or a browser test changed. */
  engines?: boolean
  /** Every browser project's twins run. */
  enginesAll?: boolean
}

/** The files that govern every step: the manifests, the lockfile, the shared configuration. */
export const GOVERNING: ReadonlySet<string> = new Set([
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'vitest.config.ts',
  // A Vite plugin of the `angular` and `elements` projects, which `vitest.config.ts` imports. It
  // transforms every module those projects load, and no test file imports it.
  'packages/elements-ui/reach-through.ts',
  'tsconfig.base.json',
  '.node-version',
  '.npmrc',
  // What git leaves out is what every law that lists the repository's files reads.
  '.gitignore',
])

/**
 * The modules `vitest.config.ts` imports that change less than every step, each with what a
 * change to it reaches. A module the configuration imports is in `GOVERNING`, in the
 * whole-project table (`always-in-project.ts`) or here, and a law holds the three to its imports.
 */
export const CONFIG_PARTS: Readonly<Record<string, string>> = {
  'scripts/logic-halves/unmeasured.ts':
    'names which logic files run without coverage. The two halves together are the logic project whatever it says, so its rule runs that project and no browser project',
  'apps/docs/src/studio/live/bridge.commands.ts':
    'the browser commands that start and stop the live link’s bridge. Only the docs project’s LiveConnection test calls them, and the always-table runs that test whenever the docs project runs in part, as a change to this file makes it',
}

/** The linters' own configuration, which the root typecheck project also reads. */
const LINT_CONFIG = new Set([
  'eslint.config.ts',
  'stylelint.config.js',
  '.prettierrc.json',
  '.prettierignore',
])

/** Pages for people at the root. The laws read them as text, and no build or page does. */
const ROOT_TEXT = new Set([
  'AGENTS.md',
  'CLAUDE.md',
  'README.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'PRIVACY.md',
  'SECURITY.md',
  'TERMS.md',
  'LICENSE',
  'NOTICE',
])

/**
 * Folders only the `logic` project reads: the changesets, the workflows, the generated plugin and
 * its marketplaces, and `pnpm proof`, which no gate runs.
 */
const LOGIC_ONLY = ['.changeset/', '.github/', '.claude-plugin/', '.agents/', 'plugins/', 'proof/']

/**
 * Folders nothing reads: an agent's local settings, which every tool and law leaves out
 * (`.claude/`), and the logo files, which are for people.
 */
const INERT = ['.claude/', 'logos/']

/**
 * What the native gates read beyond `platforms/` and their scripts. Every file they generate (the
 * contracts, the icon tables, the token sources, the examples' screens) is committed, and a law in
 * the `logic` project fails when one is stale, so a change to what they are generated from arrives
 * with the regenerated files under `platforms/`. What remains is the generator and its laws, which
 * each native gate runs again, and the CLI, which writes an app from each starter that only a
 * native gate builds.
 */
const NATIVE_INPUTS = ['packages/native/', 'packages/cli/']

/**
 * What `AGENTS.md` calls a member, a recipe or a foundation, after which `pnpm gate:engines` is
 * owed. The engine and the theme are counted with the foundations, which re-export them, and the
 * conformance runner with the browser tests, which it drives.
 */
const ENGINE_OWED = [
  /^packages\/(react|vue|svelte|solid|angular|elements)(-ui)?\//,
  /^packages\/(recipes|engine|theme|conformance)\//,
  /^packages\/shells\/src\/members\//,
]

/** A package's page: its `README.md` or its `CHANGELOG.md`. */
const PACKAGE_PAGE = /^[^/]+\/[^/]+\/(README|CHANGELOG)\.md$/

/**
 * The files of the docs site's specimen document that the layout scan draws each member's whole
 * gallery with (`scripts/layout.mjs`): the document, its module, the gallery's harness, and the
 * site's themes, fonts and configuration. The packages it imports reach the scan through the
 * graph.
 */
const GALLERY_DOCUMENT: ReadonlySet<string> = new Set([
  'apps/docs/frame.html',
  'apps/docs/src/frame.tsx',
  'apps/docs/src/harness/Gallery.tsx',
  'apps/docs/src/harness/gallery.module.css',
  'apps/docs/src/themes.ts',
  'apps/docs/src/fonts.ts',
  'apps/docs/src/fonts.gen.ts',
  'apps/docs/vite.config.ts',
])

/** The applications whose builds the layout scan draws its pages in. */
const LAYOUT_APPS: readonly string[] = ['apps/docs', 'apps/samples']

/** The files ESLint reads. */
const ESLINT_FILE = /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte)$/
/** Files a rule reads beside the file it lints: an Angular template, an imported stylesheet. */
const READ_BY_RULES = /\.(html|css)$/
/** Files that can hold a comment the inventory counts. */
const SOURCE_FILE = /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte|html)$/

const startsWithAny = (path: string, prefixes: readonly string[]) =>
  prefixes.some((prefix) => (prefix.endsWith('/') ? path.startsWith(prefix) : path === prefix))

/** Each scripts file the gates run, onto what it governs. Tried in order. */
const SCRIPT_RULES: { match: RegExp; rule: string; effect: Partial<Effect> }[] = [
  {
    match: /^scripts\/typecheck\.(mjs|d\.mts)$/,
    rule: 'the typecheck runner',
    effect: { typecheckAll: true },
  },
  {
    match: /^scripts\/(lint\.mjs$|lint\/)/,
    rule: 'the lint runner',
    effect: { lintAll: true, own: 'scripts', typecheck: ['scripts/tsconfig.json'] },
  },
  {
    match: /^scripts\/gate-engines\.mjs$/,
    rule: 'the engines gate',
    effect: { engines: true, enginesAll: true },
  },
  {
    match: /^scripts\/(gate-no-build\.mjs$|no-build-page\/)/,
    rule: 'the static-page check',
    effect: { stages: { noBuild: true } },
  },
  {
    match: /^scripts\/(gate-next\.mjs$|next-app\/)/,
    rule: 'the Next.js gate',
    effect: { stages: { next: true } },
  },
  {
    match: /^scripts\/(gate-astro\.mjs$|astro-app\/)/,
    rule: 'the Astro gate',
    effect: { stages: { astro: true } },
  },
  {
    match: /^scripts\/(site\.mjs$|site\/|size\/routes\.json$)/,
    rule: 'the site check',
    effect: { stages: { site: true } },
  },
  {
    match: /^scripts\/layout\.mjs$/,
    rule: 'the layout scan',
    effect: { stages: { layout: true } },
  },
  {
    match: /^scripts\/(size\.mjs$|size\/)/,
    rule: 'the size budgets',
    effect: { size: 'all' },
  },
  {
    // The list is TypeScript the planner imports too, so the scripts' project checks it.
    match: /^scripts\/(build-packages\.mjs$|build-packages\/)/,
    rule: 'the package builds',
    effect: {
      own: 'scripts',
      typecheck: ['scripts/tsconfig.json'],
      stages: { buildPackages: true },
    },
  },
  {
    match: /^scripts\/(ios-[\w-]+\.mjs)$/,
    rule: 'a step of the iOS gate',
    effect: { native: { ios: true } },
  },
  {
    match: /^scripts\/(android-[\w-]+\.mjs)$/,
    rule: 'a step of the Android gate',
    effect: { native: { android: true } },
  },
  {
    match: /^scripts\/(native-audits\/|emit-native\.mjs$|emit-examples\.mjs$)/,
    rule: 'what both native gates check',
    effect: { native: { ios: true, android: true } },
  },
  {
    // Each is read or run by a law in the `logic` project, and by no other step.
    match:
      /^scripts\/((emit-theme|spec-reference|agents|publish-packages|published-ranges|published-side-effects|trust-npmjs|sync|which|docs-index|project-schema)\.mjs$|sync\/)/,
    rule: 'a script a law reads',
    effect: {},
  },
  {
    // A person runs each by hand: one writes the font metrics, which are committed and held by a
    // law, one pushes a release that is already published, and one draws the README's pictures.
    match: /^scripts\/(font-metrics|release-push|readme-images)\.mjs$/,
    rule: 'a script a person runs, which no step runs',
    effect: {},
  },
  {
    // `pnpm performance` is run by hand and by no gate. Its fixture is TypeScript the scripts'
    // project checks.
    match: /^scripts\/(performance\.mjs$|performance\/)/,
    rule: 'the performance measure, which a person runs',
    effect: { own: 'scripts', typecheck: ['scripts/tsconfig.json'] },
  },
  {
    match:
      /^scripts\/(affected\/|flaky\/|ci\/|gate-turn\/|gate-affected\.mjs$|gate-record\.(mjs|d\.mts|test\.ts)$|flaky\.mjs$|gate-turn\.mjs$|tsconfig\.json$)/,
    rule: 'the gate tooling',
    effect: { own: 'scripts', typecheck: ['scripts/tsconfig.json'] },
  },
  {
    // `vitest.config.ts` imports the list, so the root project checks it too.
    match: /^scripts\/logic-halves\//,
    rule: 'the halves of the logic project',
    effect: { own: 'scripts', typecheck: ['scripts/tsconfig.json', 'tsconfig.json'] },
  },
]

/** `design/`, by what reads each part. */
function designEffect(path: string): Effect {
  const base = { logic: true }
  if (/^design\/(systems|palettes|motion)\/|^design\/(defaults|charts-wheel)\.json$/.test(path)) {
    return {
      ...base,
      rule: 'a decision the theme reads',
      inputOf: path.startsWith('design/motion/')
        ? ['packages/theme', 'packages/engine']
        : ['packages/theme'],
    }
  }
  if (path === 'design/icons.json') {
    return {
      ...base,
      rule: 'the icon roles the engine imports',
      inputOf: ['packages/engine', 'packages/registry'],
    }
  }
  if (path.startsWith('design/conventions/')) {
    return { ...base, rule: 'a convention the engine follows', inputOf: ['packages/engine'] }
  }
  if (
    /^design\/(components|archetypes|frameworks|platforms|native|screens)\//.test(path) ||
    /^design\/(icons|README)\.md$/.test(path)
  ) {
    return { ...base, rule: 'a spec or map the registry reads', inputOf: ['packages/registry'] }
  }
  return { ...base, rule: 'a file in design/ no rule names', inputOf: ['packages/theme'] }
}

/** The project whose include patterns match a repository-relative path, if one does. */
export function projectOf(path: string, projects: VitestProject[]): VitestProject | undefined {
  return projects.find((project) => {
    const relative = project.dir === '.' ? path : posix.relative(project.dir, path)
    if (relative.startsWith('..')) return false
    return (
      project.include.some((pattern) => matchesGlob(relative, pattern)) &&
      !project.exclude.some((pattern) => matchesGlob(relative, pattern))
    )
  })
}

/** The rule a path falls under, and whether it governs every step. */
export function ruleOf(change: Change, facts: Facts): { rule: string; full: boolean } {
  const effect = classify(change, facts)
  return { rule: effect.rule, full: effect.full === true }
}

/** The rules that name no path, under which a path runs the whole gate. */
export const FALLBACK_RULES = ['no rule names it', 'a script no rule names, which a step may run']

/** The scripts an install runs, which every step depends on. */
const INSTALL_SCRIPTS = ['preinstall', 'install', 'postinstall', 'prepare']

/**
 * The scripts `pnpm gate` runs: each step's script, the scripts an install runs, and every script
 * those name with `pnpm <name>` or `pnpm run <name>`, followed to the end.
 */
export function scriptsTheGateRuns(
  scripts: Readonly<Record<string, string>>,
  steps: readonly string[],
): Set<string> {
  const named = (command: string) =>
    [...command.matchAll(/\bpnpm (?:(?:--silent|-s) )?(?:run )?([a-z][\w:-]*)/g)]
      .map((match) => match[1] ?? '')
      .filter((name) => scripts[name] !== undefined)
  const runs = new Set<string>()
  const queue = [...steps.flatMap(named), ...INSTALL_SCRIPTS.filter((name) => name in scripts)]
  while (queue.length > 0) {
    const name = queue.pop() as string
    if (runs.has(name)) continue
    runs.add(name)
    queue.push(...named(scripts[name] ?? ''))
  }
  return runs
}

/**
 * A change to the root manifest's scripts alone. A script the gate runs, or one an install runs,
 * changes what every step checks, so it is the full gate. The iOS, Android and engines gates'
 * own scripts owe those gates. Any other script is run by a person or by no step, and the laws
 * that read the scripts are in the `logic` project.
 */
function classifyScripts(changed: readonly string[], facts: Facts): Effect | null {
  if (facts.scripts === undefined) return null
  const gateRuns = scriptsTheGateRuns(facts.scripts, facts.gateSteps)
  if (changed.some((name) => gateRuns.has(name))) return null
  const ios = changed.includes('gate:ios')
  const android = changed.includes('gate:android')
  const engines = changed.includes('gate:engines')
  return {
    rule: `only its scripts changed (${changed.join(', ')}), and no step of the gate runs them`,
    logic: true,
    ...(ios || android ? { native: { ios, android } } : {}),
    ...(engines ? { engines: true, enginesAll: true } : {}),
  }
}

function classify(change: Change, facts: Facts): Effect {
  const { path } = change
  if (path === 'package.json' && change.scripts !== undefined) {
    const effect = classifyScripts(change.scripts, facts)
    if (effect !== null) return effect
  }
  if (GOVERNING.has(path)) return { rule: 'it governs every step', full: true, logic: true }
  if (startsWithAny(path, INERT)) return { rule: 'nothing reads it', logic: false }
  if (path.startsWith('cloudflare/') || path === 'wrangler.jsonc') {
    // The host's worker and its configuration. No step builds or runs them; the linters read them.
    return { rule: 'the site’s hosting, which only the linters read', logic: false, lintAll: true }
  }
  if (LINT_CONFIG.has(path)) {
    return {
      rule: "the linters' configuration",
      logic: true,
      lintAll: true,
      typecheck: ['tsconfig.json'],
    }
  }
  if (path === 'tsconfig.json') {
    return { rule: 'the root typecheck project', logic: true, typecheck: ['tsconfig.json'] }
  }
  if (path === 'Package.swift') {
    return { rule: 'the Swift package an app adds by URL', logic: true, native: { ios: true } }
  }
  if (path === 'jitpack.yml') {
    return {
      rule: "JitPack's build of the Android library",
      logic: true,
      native: { android: true },
    }
  }
  if (ROOT_TEXT.has(path)) return { rule: 'a page at the root', logic: true }
  if (startsWithAny(path, LOGIC_ONLY)) return { rule: 'a file only laws read', logic: true }

  if (path === 'docs/rules.md') {
    return {
      rule: 'the ladder the registry reads',
      logic: true,
      inputOf: ['packages/registry', 'apps/docs'],
    }
  }
  if (path.startsWith('docs/')) {
    return { rule: 'a guide the docs site publishes', logic: true, inputOf: ['apps/docs'] }
  }
  if (path.startsWith('design/')) return designEffect(path)

  if (path.startsWith('platforms/')) {
    const ios = path.startsWith('platforms/ios/')
    const android = path.startsWith('platforms/android/')
    const dart = path.startsWith('platforms/dart/')
    return {
      rule: ios
        ? 'the SwiftUI packages'
        : android
          ? 'the Compose packages'
          : dart
            ? 'the Dart tokens'
            : 'a native platform',
      logic: true,
      native: dart ? {} : { ios: ios || !android, android: android || !ios },
    }
  }
  if (path.startsWith('eval/')) {
    return {
      rule: 'the agent eval',
      logic: true,
      own: 'eval',
      typecheck: ['eval/tsconfig.json'],
    }
  }
  if (path.startsWith('scripts/')) {
    const fixture = /^scripts\/size\/([\w-]+)\.(tsx|ts|html)$/.exec(path)?.[1]
    if (fixture !== undefined) {
      return { rule: 'a size fixture', logic: true, size: [fixture] }
    }
    const script = SCRIPT_RULES.find(({ match }) => match.test(path))
    if (script) return { rule: script.rule, logic: true, ...script.effect }
    return {
      rule: 'a script no rule names, which a step may run',
      full: true,
      logic: true,
    }
  }

  const owner = facts.packages.find((entry) => path.startsWith(`${entry.dir}/`))
  if (owner && PACKAGE_PAGE.test(path)) {
    // Its laws and its packaging tests read it, and the published package carries it.
    return { rule: `the page of ${owner.name}`, logic: true }
  }
  const fixtures = /^(.*\/fixtures)\//.exec(path)?.[1]
  if (owner && fixtures !== undefined && !fixtures.includes('/src/')) {
    // A test reads a fixture: a node test by its path, which the `logic` project runs whole, a
    // browser test by importing it, which `fixtureReaders` lists.
    return {
      rule: `a fixture of ${owner.name}`,
      logic: true,
      own: owner.dir,
      test: true,
      readBy: facts.fixtureReaders[fixtures] ?? [],
    }
  }
  if (owner) {
    const project = projectOf(path, facts.vitest)
    const test = project !== undefined
    const gallery = GALLERY_DOCUMENT.has(path)
    return {
      rule: test
        ? `a test of ${owner.name}`
        : gallery
          ? `a file of ${owner.name} the members’ galleries are drawn with`
          : `a file of ${owner.name}`,
      logic: true,
      own: owner.dir,
      test,
      native:
        !test && startsWithAny(path, NATIVE_INPUTS) ? { ios: true, android: true } : undefined,
      engines:
        ENGINE_OWED.some((pattern) => pattern.test(path)) ||
        (project !== undefined && project.engine !== 'node'),
      ...(gallery ? { stages: { layout: true } } : {}),
    }
  }

  return { rule: 'no rule names it', full: true, logic: true }
}

/* -------------------------------------------------------------------------- */
/* The graph                                                                  */
/* -------------------------------------------------------------------------- */

interface Reach {
  /** Packages whose run-time code or what it reads changed, by directory, with why. */
  runtime: Map<string, string>
  /** Packages whose tests or build read a changed package, with why. */
  tested: Map<string, string>
  /** Whether each package in `runtime` has changed source or only what it reads. */
  kinds: Map<string, Kind>
}

type Kind = 'source' | 'data'

/**
 * The packages a change reaches. A change of source crosses every run-time and bundling edge; a
 * change of what a package reads as data crosses only run-time edges, since a bundling package
 * takes the other's modules and not what they read.
 */
function reach(changed: Map<string, { why: string; kind: Kind }>, facts: Facts): Reach {
  const dirOf = (name: string) => facts.packages.find((entry) => entry.name === name)?.dir
  const runtime = new Map<string, string>()
  const kinds = new Map<string, Kind>()
  const queue: string[] = []
  for (const [dir, { why, kind }] of changed) {
    runtime.set(dir, why)
    kinds.set(dir, kind)
    queue.push(dir)
  }
  while (queue.length > 0) {
    const dir = queue.shift() as string
    const name = facts.packages.find((entry) => entry.dir === dir)?.name
    if (name === undefined) continue
    const kind = kinds.get(dir) as Kind
    for (const dependent of facts.packages) {
      const edge = dependent.runtime.includes(name)
        ? 'runtime'
        : kind === 'source' && dependent.bundled.includes(name)
          ? 'bundled'
          : undefined
      if (edge === undefined) continue
      const known = kinds.get(dependent.dir)
      if (known === 'source' || known === kind) continue
      if (!runtime.has(dependent.dir)) {
        runtime.set(
          dependent.dir,
          `${edge === 'bundled' ? 'bundles' : 'imports'} ${name}, which ${runtime.get(dir)}`,
        )
      }
      kinds.set(dependent.dir, kind)
      queue.push(dependent.dir)
    }
  }
  const tested = new Map(runtime)
  const firstReached = (names: string[]) =>
    names.find((name) => {
      const dir = dirOf(name)
      return dir !== undefined && runtime.has(dir)
    })
  for (const dependent of facts.packages) {
    if (tested.has(dependent.dir)) continue
    const used = firstReached(dependent.development)
    if (used !== undefined) {
      tested.set(
        dependent.dir,
        `its tests or build read ${used}, which ${runtime.get(dirOf(used) as string)}`,
      )
    }
  }
  for (const loose of facts.loose) {
    if (tested.has(loose.dir)) continue
    const used = firstReached(loose.imports)
    if (used !== undefined) {
      tested.set(loose.dir, `imports ${used}, which ${runtime.get(dirOf(used) as string)}`)
    }
  }
  return { runtime, tested, kinds }
}

/** The workspace packages a package imports or bundles, itself included, by name. */
function closure(name: string, facts: Facts): Set<string> {
  const byName = new Map(facts.packages.map((entry) => [entry.name, entry]))
  const seen = new Set<string>()
  const queue = [name]
  while (queue.length > 0) {
    const next = queue.shift() as string
    const entry = byName.get(next)
    if (seen.has(next) || entry === undefined) continue
    seen.add(next)
    queue.push(...entry.runtime, ...entry.bundled, ...(facts.buildAfter[next] ?? []))
  }
  return seen
}

/** The packages a project tests: the ones its include patterns reach into. */
export function projectPackages(project: VitestProject, facts: Facts): string[] {
  const owners = new Set<string>()
  for (const pattern of project.include) {
    for (const expanded of expandBraces(pattern)) {
      // The leading steps with no wildcard: the directory every match lies under.
      const steps = expanded.split('/')
      const wild = steps.findIndex((step) => /[*?[]/.test(step))
      const fixed = wild === -1 ? steps.slice(0, -1) : steps.slice(0, wild)
      const prefix = posix.join(project.dir, ...fixed)
      for (const entry of facts.packages) {
        if (`${prefix}/`.startsWith(`${entry.dir}/`) || `${entry.dir}/`.startsWith(`${prefix}/`)) {
          owners.add(entry.dir)
        }
      }
    }
  }
  return [...owners].sort()
}

/** `{a,b}/x.{ts,tsx}` as the four patterns it stands for. */
export function expandBraces(pattern: string): string[] {
  const open = pattern.indexOf('{')
  if (open === -1) return [pattern]
  const close = pattern.indexOf('}', open)
  const options = pattern.slice(open + 1, close).split(',')
  return options.flatMap((option) =>
    expandBraces(`${pattern.slice(0, open)}${option}${pattern.slice(close + 1)}`),
  )
}

/**
 * A glob as a regular expression: `**` any run of path steps, dotted ones included, `*` and `?`
 * within one step, and `{a,b}` either word.
 */
export function globExpression(glob: string): RegExp {
  const known = expressions.get(glob)
  if (known !== undefined) return known
  const alternatives = expandBraces(glob).map((pattern) => {
    let out = ''
    for (let index = 0; index < pattern.length; index += 1) {
      const char = pattern[index] as string
      if (char === '*' && pattern[index + 1] === '*') {
        const slash = pattern[index + 2] === '/'
        out += slash ? '(?:.*/)?' : '.*'
        index += slash ? 2 : 1
      } else if (char === '*') {
        out += '[^/]*'
      } else if (char === '?') {
        out += '[^/]'
      } else {
        out += char.replace(/[.+^${}()|[\]\\]/g, '\\$&')
      }
    }
    return out
  })
  const expression = new RegExp(`^(?:${alternatives.join('|')})$`)
  expressions.set(glob, expression)
  return expression
}

const expressions = new Map<string, RegExp>()

/**
 * Whether a path matches a list of globs, read in order: a glob takes the path in, and one that
 * starts with `!` takes it back out.
 */
export function matchesGlobs(path: string, globs: readonly string[]): boolean {
  let matched = false
  for (const glob of globs) {
    const negated = glob.startsWith('!')
    if (negated === matched && globExpression(negated ? glob.slice(1) : glob).test(path)) {
      matched = !negated
    }
  }
  return matched
}

/** The workspace package or loose directory a typecheck project checks. */
export function typecheckOwner(project: string): string {
  const dir = posix.dirname(project)
  return dir
}

/**
 * The packages a size fixture measures: the ones it imports, or the elements vocabulary for a page
 * with no build, which loads its no-build files.
 */
function fixturePackages(fixture: string, facts: Facts): string[] {
  const imported = facts.sizeImports[fixture] ?? []
  return imported.length > 0 ? imported : ['@polymorph/elements-ui']
}

/* -------------------------------------------------------------------------- */
/* The slow logic files and the browser projects in part                      */
/* -------------------------------------------------------------------------- */

type Effects = { change: Change; effect: Effect }[]

/**
 * Why a slow logic file runs, or nothing when it reads nothing that changed: the file changed, a
 * path it reads changed, a file of a package it reads changed, or a package it reads imports or
 * bundles one that changed.
 */
function heavyReason(
  entry: HeavyLogicTest,
  effects: Effects,
  runtime: Reach['runtime'],
  facts: Facts,
): string | undefined {
  const dirs = entry.packages
    .map((name) => facts.packages.find((candidate) => candidate.name === name))
    .filter((found): found is WorkspacePackage => found !== undefined)
  for (const { change } of effects) {
    if (change.path === entry.file) return 'it changed'
  }
  for (const { dir, name } of dirs) {
    if (runtime.has(dir)) return `reads ${name}, which ${runtime.get(dir)}`
  }
  for (const { change } of effects) {
    const owner = dirs.find(({ dir }) => change.path.startsWith(`${dir}/`))
    // A package's page is read by its own laws and packed with it, and runs nothing elsewhere.
    const page =
      owner !== undefined &&
      PACKAGE_PAGE.test(change.path) &&
      !entry.file.startsWith(`${owner.dir}/`)
    if (owner !== undefined && !page && projectOf(change.path, facts.vitest) === undefined) {
      return `reads ${owner.name}, which has ${describeChange(change)}`
    }
    if (matchesGlobs(change.path, entry.paths)) return `reads ${describeChange(change)}`
  }
  return undefined
}

/**
 * The packages a browser project's tests can read, by directory: the packages it tests, what they
 * import or their tests read, and what those import or bundle.
 */
function projectReads(owners: string[], facts: Facts): Set<string> {
  const byName = new Map(facts.packages.map((entry) => [entry.name, entry]))
  const dirs = new Set<string>(owners)
  const queue = owners.flatMap((dir) => {
    const entry = facts.packages.find((candidate) => candidate.dir === dir)
    return entry === undefined ? [] : [...entry.runtime, ...entry.development, ...entry.bundled]
  })
  while (queue.length > 0) {
    const entry = byName.get(queue.shift() as string)
    if (entry === undefined || dirs.has(entry.dir)) continue
    dirs.add(entry.dir)
    queue.push(...entry.runtime, ...entry.bundled)
  }
  return dirs
}

/** Why a change a browser project reads needs the whole project, or nothing when vitest can relate every one. */
function wholeReason(
  project: VitestProject,
  reads: Set<string>,
  effects: Effects,
  facts: Facts,
): string | undefined {
  for (const { change, effect } of effects) {
    const data = (effect.inputOf ?? []).find((dir) => reads.has(dir))
    if (data !== undefined) {
      return `${describeChange(change)} is what ${data} reads as data, which vitest cannot follow`
    }
    if (effect.own === undefined || effect.test || !reads.has(effect.own)) continue
    if (change.status === 'D') {
      return `${change.path} was deleted, so vitest cannot relate a test to it`
    }
    if (project.setup.includes(change.path)) {
      return `${change.path} is the project's setup file, which vitest loads outside the import graph`
    }
    const rule = facts.wholeProject.find((entry) => matchesGlobs(change.path, entry.match))
    if (rule !== undefined) return `${change.path} changed: ${rule.reason}`
    if (!RELATABLE.test(change.path)) {
      return `${change.path} is not a module vitest follows from a test`
    }
  }
  return undefined
}

/** The extensions of the modules vitest transforms and follows from a test. */
const RELATABLE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|vue|svelte|css)$/

/**
 * The changed modules a browser project's tests can import, with every stylesheet that composes
 * from a changed one, which vitest does not follow.
 */
function relatedFiles(reads: Set<string>, effects: Effects, facts: Facts): string[] {
  const found = new Set<string>()
  const queue = effects
    .filter(({ effect }) => effect.own !== undefined && !effect.test && reads.has(effect.own))
    .map(({ change }) => change.path)
  while (queue.length > 0) {
    const path = queue.shift() as string
    if (found.has(path)) continue
    found.add(path)
    queue.push(...(facts.composedBy[path] ?? []))
  }
  return [...found].sort()
}

/* -------------------------------------------------------------------------- */
/* The plan                                                                   */
/* -------------------------------------------------------------------------- */

const ENGINES = ['firefox', 'webkit'] as const

function twins(runs: ProjectRun[], facts: Facts): Plan['engines'] {
  return ENGINES.map((engine) => ({
    engine,
    projects: runs.flatMap((run) => {
      const twin = facts.vitest.find(
        (project) => project.base === run.project && project.engine === engine,
      )
      return twin ? [{ ...run, project: twin.name }] : []
    }),
  }))
}

const browserProjects = (facts: Facts) =>
  facts.vitest.filter((project) => project.engine === 'chromium')

/** The full gate, as a plan. */
export function fullPlan(facts: Facts, why = 'the full gate'): Plan {
  const browser = browserProjects(facts).map((project) => ({
    project: project.name,
    files: 'all' as const,
  }))
  const apps = facts.packages.filter((entry) => entry.dir.startsWith('apps/'))
  return {
    full: true,
    typecheck: [...facts.typecheck],
    lint: { eslint: 'all', stylelint: 'all', prettier: 'all' },
    inventory: true,
    vitest: [{ project: 'logic', files: 'all' }, ...browser],
    coverage: true,
    builds: apps.map((entry) => entry.name).sort(),
    stages: {
      site: true,
      layout: true,
      buildPackages: [...facts.packageBuilds],
      size: [...facts.sizeFixtures],
      noBuild: true,
      next: true,
      astro: true,
    },
    native: { ios: true, android: true },
    engines: twins(browser, facts),
    enginesOwed: true,
    reasons: { full: `runs: ${why}` },
  }
}

const describeChange = (change: Change) =>
  `${change.path}${change.status === 'A' ? ' (added)' : change.status === 'D' ? ' (deleted)' : ''}`

export function plan(changes: Change[], facts: Facts): Plan {
  const effects = changes.map((change) => ({ change, effect: classify(change, facts) }))
  const governing = effects.find(({ effect }) => effect.full)
  if (governing) {
    return fullPlan(
      facts,
      `${describeChange(governing.change)} changed, and ${governing.effect.rule}`,
    )
  }

  const reasons: Record<string, string> = {}
  const first = (predicate: (effect: Effect) => unknown) =>
    effects.find(({ effect }) => predicate(effect))
  const because = (found: { change: Change; effect: Effect }) =>
    `${describeChange(found.change)} changed (${found.effect.rule})`

  /* The packages each change reaches. */
  const changed = new Map<string, { why: string; kind: Kind }>()
  const testFiles = new Map<string, string[]>()
  const addTest = (dir: string, file: string) => {
    const files = testFiles.get(dir) ?? []
    if (!files.includes(file)) testFiles.set(dir, [...files, file])
  }
  for (const { change, effect } of effects) {
    if (effect.own !== undefined && !effect.test && changed.get(effect.own)?.kind !== 'source') {
      changed.set(effect.own, { why: `has ${describeChange(change)}`, kind: 'source' })
    }
    if (effect.own !== undefined && effect.test) addTest(effect.own, change.path)
    for (const file of effect.readBy ?? []) {
      const reader = facts.packages.find((entry) => file.startsWith(`${entry.dir}/`))
      if (reader) addTest(reader.dir, file)
    }
    for (const dir of effect.inputOf ?? []) {
      if (!changed.has(dir)) changed.set(dir, { why: `reads ${change.path}`, kind: 'data' })
    }
  }
  const { runtime, tested, kinds } = reach(changed, facts)
  const nameOf = (dir: string) => facts.packages.find((entry) => entry.dir === dir)?.name ?? dir

  /* Typecheck. */
  const typecheckAll = first((effect) => effect.typecheckAll)
  const typecheckNamed = new Set(effects.flatMap(({ effect }) => effect.typecheck ?? []))
  const typecheck = facts.typecheck.filter((project) => {
    if (typecheckAll) {
      reasons[`typecheck:${project}`] = `runs: ${because(typecheckAll)}`
      return true
    }
    const owner = typecheckOwner(project)
    if (typecheckNamed.has(project)) {
      const found = first((effect) => effect.typecheck?.includes(project)) as {
        change: Change
        effect: Effect
      }
      reasons[`typecheck:${project}`] = `runs: ${because(found)}`
      return true
    }
    if (tested.has(owner)) {
      reasons[`typecheck:${project}`] = `runs: ${nameOf(owner)} ${tested.get(owner)}`
      return true
    }
    if (testFiles.has(owner)) {
      reasons[`typecheck:${project}`] =
        `runs: a test of ${nameOf(owner)} changed (${testFiles.get(owner)?.[0]})`
      return true
    }
    return false
  })
  reasons.typecheck =
    typecheck.length === facts.typecheck.length
      ? 'runs: every project'
      : typecheck.length === 0
        ? 'skipped: no project checks a changed file or what it imports'
        : `runs ${typecheck.length} of ${facts.typecheck.length} projects; the rest check nothing that changed`

  /* Lint. */
  const present = changes.filter((change) => change.status !== 'D').map((change) => change.path)
  const lintAll = first((effect) => effect.lintAll)
  const rulesChanged = runtime.has('packages/rules')
  let lint: Plan['lint']
  if (lintAll) {
    lint = { eslint: 'all', stylelint: 'all', prettier: 'all' }
    reasons.lint = `runs every tool on the whole tree: ${because(lintAll)}`
  } else {
    const ruleDirs = new Set<string>()
    for (const path of present.filter((file) => READ_BY_RULES.test(file))) {
      const owner = facts.packages.find((entry) => path.startsWith(`${entry.dir}/`))
      if (owner) ruleDirs.add(owner.dir)
    }
    const eslintFiles = [...present.filter((file) => ESLINT_FILE.test(file)), ...ruleDirs]
    const cssFiles = present.filter((file) => /^(packages|apps)\/.*\.css$/.test(file))
    lint = {
      eslint: rulesChanged ? 'all' : eslintFiles,
      stylelint: rulesChanged ? 'all' : cssFiles,
      prettier: present,
    }
    reasons.lint = rulesChanged
      ? `ESLint and Stylelint read the whole tree: @polymorph/rules ${runtime.get('packages/rules')}, and their configs read its rules and the engine's token values; Prettier reads the changed files`
      : 'reads the changed files: no rule, config or token value the linters read changed'
  }
  const lintEmpty = (Object.values(lint) as Scope[]).every(
    (scope) => scope !== 'all' && scope.length === 0,
  )
  if (lintEmpty) reasons.lint = 'skipped: no changed file a linter reads'

  /* Inventory. */
  const inventory =
    rulesChanged || changes.some((change) => SOURCE_FILE.test(change.path) && change.status !== 'D')
  reasons.inventory = inventory
    ? 'runs: a changed source file can hold a comment it counts'
    : 'skipped: no changed source file can hold a comment it counts'

  /* The logic project. */
  const vitest: ProjectRun[] = []
  const logic = first((effect) => effect.logic)
  if (logic) {
    const heavy = facts.heavyLogic.map((entry) => ({
      file: entry.file,
      why: heavyReason(entry, effects, runtime, facts),
    }))
    const left = new Set(heavy.filter(({ why }) => why === undefined).map(({ file }) => file))
    const running = heavy.filter(({ why }) => why !== undefined)
    const slow =
      running.length === 0
        ? 'no slow file reads a changed file'
        : `${running.length} slow file${running.length === 1 ? '' : 's'} read a changed file: ${running.map(({ file, why }) => `${file} (${why})`).join('; ')}`
    if (left.size === 0) {
      vitest.push({ project: 'logic', files: 'all' })
      reasons['vitest:logic'] = `runs whole: ${because(logic)}; ${slow}`
    } else {
      const files = facts.logicFiles.filter((file) => !left.has(file))
      vitest.push({ project: 'logic', files })
      reasons['vitest:logic'] =
        `runs ${files.length} of ${facts.logicFiles.length} files: ${because(logic)}; ${slow}; the other ${left.size} slow files in scripts/affected/heavy-logic.ts read nothing that changed`
    }
  } else {
    reasons['vitest:logic'] = 'skipped: no law reads a changed file'
  }

  /* The browser projects. */
  for (const project of browserProjects(facts)) {
    const owners = projectPackages(project, facts)
    const changedTests = owners
      .flatMap((dir) => testFiles.get(dir) ?? [])
      .filter((file) => projectOf(file, [project]) !== undefined)
    const reached = owners.find((dir) => tested.has(dir))
    if (reached === undefined) {
      if (changedTests.length > 0) {
        vitest.push({ project: project.name, files: changedTests })
        reasons[`vitest:${project.name}`] =
          `runs the changed tests only: ${changedTests.join(', ')}`
      } else {
        reasons[`vitest:${project.name}`] =
          `skipped: nothing ${owners.map(nameOf).join(' or ')} reads changed`
      }
      continue
    }
    const reaches = `${nameOf(reached)} ${tested.get(reached)}`
    const reads = projectReads(owners, facts)
    const whole = wholeReason(project, reads, effects, facts)
    const related = relatedFiles(reads, effects, facts)
    if (whole !== undefined || related.length === 0) {
      vitest.push({ project: project.name, files: 'all' })
      reasons[`vitest:${project.name}`] =
        `runs whole: ${reaches}; ${whole ?? 'no changed module it imports names what reached it'}`
      continue
    }
    const always = (facts.alwaysInProject[project.base] ?? []).map((entry) => entry.file)
    const files = [...new Set([...always, ...changedTests])]
    vitest.push({ project: project.name, files, related })
    reasons[`vitest:${project.name}`] =
      `runs the tests vitest relates to ${related.length} changed file${related.length === 1 ? '' : 's'}, ${always.length} that read files outside the import graph${changedTests.length > 0 ? `, and ${changedTests.length} changed` : ''}: ${reaches}`
  }

  /* Coverage. */
  reasons.coverage =
    'owed at the full gate: coverage measures the logic project whole, and its thresholds are held at a release'

  /*
   * The applications' builds, the site and the layout scan. The scan draws every member's gallery
   * in the docs site's specimen document and the sample screens in the samples app, so it runs when
   * the samples app is reached, when a package the docs site imports is, or when a file of the
   * specimen document changed (`GALLERY_DOCUMENT`). A guide reaches the docs site and draws no
   * gallery.
   */
  const stageBy = (stage: keyof NonNullable<Effect['stages']>) =>
    first((effect) => effect.stages?.[stage])
  const site = runtime.has('apps/docs') || stageBy('site') !== undefined
  const galleries = (facts.packages.find((entry) => entry.dir === 'apps/docs')?.runtime ?? [])
    .map((name) => facts.packages.find((entry) => entry.name === name)?.dir)
    .find((dir) => dir !== undefined && runtime.has(dir))
  const layoutBy = runtime.has('apps/samples') ? 'apps/samples' : galleries
  const layout = layoutBy !== undefined || stageBy('layout') !== undefined
  const builds = facts.packages
    .filter((entry) => entry.dir.startsWith('apps/'))
    .filter(
      (entry) =>
        runtime.has(entry.dir) ||
        (entry.dir === 'apps/docs' && site) ||
        (LAYOUT_APPS.includes(entry.dir) && layout),
    )
    .map((entry) => {
      const readers = [
        ...(entry.dir === 'apps/docs' && site ? ['the site check'] : []),
        ...(LAYOUT_APPS.includes(entry.dir) && layout ? ['the layout scan'] : []),
      ]
      reasons[`build:${entry.name}`] = runtime.has(entry.dir)
        ? `runs: ${entry.name} ${runtime.get(entry.dir)}`
        : `runs: ${readers.join(' and ')} ${readers.length === 1 ? 'reads' : 'read'} its build`
      return entry.name
    })
    .sort()
  reasons.builds =
    builds.length === 0 ? 'skipped: no application imports a changed package' : 'runs'
  reasons['stage:site'] = site
    ? `runs: ${runtime.has('apps/docs') ? `@polymorph/docs ${runtime.get('apps/docs')}` : because(stageBy('site') as { change: Change; effect: Effect })}`
    : 'skipped: nothing the docs site is built from changed'
  reasons['stage:layout'] = layout
    ? `runs: ${
        layoutBy === 'apps/samples'
          ? `@polymorph/samples ${runtime.get(layoutBy)}`
          : layoutBy !== undefined
            ? `the galleries draw ${nameOf(layoutBy)}, which ${runtime.get(layoutBy)}`
            : because(stageBy('layout') as { change: Change; effect: Effect })
      }`
    : 'skipped: nothing the galleries or the sample screens are drawn with changed'

  /*
   * The size budgets, the static-page check and the Next.js gate, and the builds they read. A
   * package that imports or bundles a changed package is itself in `runtime`, so a step that
   * measures a package runs when that package is.
   */
  const reachedName = (name: string) => {
    const dir = facts.packages.find((entry) => entry.name === name)?.dir
    return dir !== undefined && runtime.has(dir)
  }
  const sizeAll = first((effect) => effect.size === 'all')
  const sizeNamed = new Set(
    effects.flatMap(({ effect }) => (Array.isArray(effect.size) ? effect.size : [])),
  )
  const size = facts.sizeFixtures.filter((fixture) => {
    if (sizeAll || sizeNamed.has(fixture)) return true
    return fixturePackages(fixture, facts).some(reachedName)
  })
  reasons['stage:size'] =
    size.length === 0
      ? 'skipped: no fixture imports a changed package'
      : sizeAll
        ? `runs every fixture: ${because(sizeAll)}`
        : `runs ${size.join(', ')}: each imports a package that changed or imports what did, or changed`

  const noBuildBy = stageBy('noBuild')
  const noBuild = noBuildBy !== undefined || reachedName('@polymorph/elements-ui')
  reasons['stage:noBuild'] = noBuild
    ? noBuildBy
      ? `runs: ${because(noBuildBy)}`
      : `runs: @polymorph/elements-ui ${runtime.get('packages/elements-ui')}`
    : "skipped: nothing the elements' no-build files are built from changed"

  const nextBy = stageBy('next')
  const nextReached = facts.nextPackages.find(reachedName)
  // The application is assembled with `polymorph add theme:plain` and the CLI's install helper,
  // so a change to the CLI's code reaches it; a change only to what the CLI reads reaches it
  // through the packages the application installs.
  const cliSource = kinds.get('packages/cli') === 'source'
  const next = nextBy !== undefined || nextReached !== undefined || cliSource
  reasons['stage:next'] = next
    ? nextBy
      ? `runs: ${because(nextBy)}`
      : nextReached !== undefined
        ? `runs: the application installs ${nextReached}, which changed or imports what did`
        : `runs: the application is assembled by @polymorph/cli, which ${runtime.get('packages/cli')}`
    : 'skipped: nothing the Next.js application installs changed'

  // The Astro site is assembled as the Next.js application is: from the published builds of the
  // packages it installs, with the CLI's theme install and install helper.
  const astroBy = stageBy('astro')
  const astroReached = facts.astroPackages.find(reachedName)
  const astro = astroBy !== undefined || astroReached !== undefined || cliSource
  reasons['stage:astro'] = astro
    ? astroBy
      ? `runs: ${because(astroBy)}`
      : astroReached !== undefined
        ? `runs: the site installs ${astroReached}, which changed or imports what did`
        : `runs: the site is assembled by @polymorph/cli, which ${runtime.get('packages/cli')}`
    : 'skipped: nothing the Astro site installs changed'

  const buildAll = stageBy('buildPackages')
  const needed = new Set<string>()
  for (const name of facts.packageBuilds) {
    const entry = facts.packages.find((candidate) => candidate.name === name)
    if (entry === undefined) continue
    // A bundling package's build takes in what its bundled packages read, too: the tools ship the
    // registry's documents.
    const rebundles = entry.bundled.some((bundled) => reachedName(bundled))
    if (buildAll || runtime.has(entry.dir) || rebundles) needed.add(name)
  }
  const readers = [
    ...size.flatMap((fixture) => fixturePackages(fixture, facts)),
    ...(noBuild ? ['@polymorph/elements-ui'] : []),
    ...(next ? facts.nextPackages : []),
    ...(astro ? facts.astroPackages : []),
  ]
  for (const name of [...needed, ...readers]) {
    for (const upstream of closure(name, facts)) {
      if (facts.packageBuilds.includes(upstream)) needed.add(upstream)
    }
  }
  const buildPackages = facts.packageBuilds.filter((name) => needed.has(name))
  reasons['stage:buildPackages'] =
    buildPackages.length === 0
      ? 'skipped: no published package changed, and no step below reads a build'
      : buildAll
        ? `builds every package: ${because(buildAll)}`
        : 'builds each published package that changed or imports one that did, what the size budgets, the static-page check, the Next.js gate and the Astro gate read, and what each of those imports'

  /* The native gates. */
  const nativeFor = (platform: 'ios' | 'android') =>
    first((effect) => effect.native?.[platform] === true)
  const ios = nativeFor('ios')
  const android = nativeFor('android')
  reasons['native.ios'] = ios
    ? `owed: ${because(ios)}, which the iOS gate reads`
    : 'not owed: nothing the iOS gate reads beyond the logic laws changed'
  reasons['native.android'] = android
    ? `owed: ${because(android)}, which the Android gate reads`
    : 'not owed: nothing the Android gate reads beyond the logic laws changed'

  /* The engines. */
  const enginesAll = first((effect) => effect.enginesAll)
  const owedBy = first((effect) => effect.engines)
  const browserRuns = enginesAll
    ? browserProjects(facts).map((project) => ({ project: project.name, files: 'all' as const }))
    : vitest.filter((run) => run.project !== 'logic')
  reasons.engines = owedBy
    ? `owed: ${because(owedBy)}; AGENTS.md asks for the engines gate after a member, a recipe, a foundation or a browser test changes`
    : 'not owed: no member, recipe, foundation or browser test changed'

  return {
    full: false,
    typecheck,
    lint,
    inventory,
    vitest,
    coverage: false,
    builds,
    stages: { site, layout, buildPackages, size, noBuild, next, astro },
    native: { ios: ios !== undefined, android: android !== undefined },
    engines: twins(browserRuns, facts),
    enginesOwed: owedBy !== undefined,
    reasons,
  }
}

/** A plan that runs nothing, for a tree with no change against its base. */
export function emptyPlan(facts: Facts): Plan {
  const nothing = plan([], facts)
  return { ...nothing, reasons: { ...nothing.reasons, empty: 'nothing changed against the base' } }
}

/** The steps of the gate script, in order, by the plan's step names. */
export function gateOrder(facts: Facts): StepKey[] {
  return facts.gateSteps.map((step) => {
    const key = GATE_STEPS[step]
    if (key === undefined) throw new Error(`the gate step \`${step}\` has no step in the plan`)
    return key
  })
}

/** The jobs of the hosted workflow (`.github/workflows/ci.yml`), and which a plan needs. */
export interface Jobs {
  typecheck: boolean
  lint: boolean
  logic: boolean
  browser: boolean
  apps: boolean
  packages: boolean
  engines: boolean
  ios: boolean
  android: boolean
}

/** Which jobs of the hosted workflow have a step of the plan to run. */
export function jobsOf(result: Plan): Jobs {
  const some = (scope: Scope) => scope === 'all' || scope.length > 0
  return {
    typecheck: result.typecheck.length > 0,
    lint:
      some(result.lint.eslint) ||
      some(result.lint.stylelint) ||
      some(result.lint.prettier) ||
      result.inventory,
    logic: result.vitest.some((run) => run.project === 'logic'),
    browser: result.vitest.some((run) => run.project !== 'logic'),
    apps: result.builds.length > 0 || result.stages.site || result.stages.layout,
    packages:
      result.stages.buildPackages.length > 0 ||
      result.stages.size.length > 0 ||
      result.stages.noBuild ||
      result.stages.next ||
      result.stages.astro,
    engines: result.enginesOwed,
    ios: result.native.ios,
    android: result.native.android,
  }
}

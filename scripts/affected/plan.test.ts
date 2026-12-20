import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

import { beforeAll, describe, expect, it } from 'vitest'

import { PACKAGE_BUILDS } from '../build-packages/steps.ts'
import { SETUP_IMPORTS } from './always-in-project.ts'
import { changedScripts, parseNameStatus } from './changes.ts'
import { astroBuilds, gateSteps, packageBuilds, readFacts, ROOT } from './facts.ts'
import {
  CONFIG_PARTS,
  expandBraces,
  FALLBACK_RULES,
  fullPlan,
  GATE_STEPS,
  gateOrder,
  GOVERNING,
  jobsOf,
  matchesGlobs,
  plan,
  projectOf,
  projectPackages,
  ruleOf,
  scriptsTheGateRuns,
  type Change,
  type Facts,
  type Plan,
  type ProjectRun,
} from './plan.ts'
import { unlistedSlowFiles } from './timing.ts'

/**
 * The plan of `pnpm gate:affected`, over the tree's own facts: the manifests, `vitest.config.ts`,
 * `scripts/typecheck.mjs` and `package.json` as they are now. A change to any of them that the
 * planner does not follow fails here.
 */

let facts: Facts
let tracked: string[]

beforeAll(async () => {
  facts = await readFacts(ROOT)
  tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
}, 60_000)

const modified = (...paths: string[]): Change[] => paths.map((path) => ({ path, status: 'M' }))
/** Each project a plan runs: whole by its name, in part as `name:files` or `name:related`. */
const projects = (result: Plan) =>
  result.vitest.map((run) =>
    run.files === 'all'
      ? run.project
      : `${run.project}:${run.related === undefined ? 'files' : 'related'}`,
  )
const runOf = (result: Plan, project: string): ProjectRun | undefined =>
  result.vitest.find((run) => run.project === project)
/** The slow logic files a plan runs. */
const heavyRun = (result: Plan) => {
  const logic = runOf(result, 'logic')
  return facts.heavyLogic
    .map((entry) => entry.file)
    .filter((file) => logic !== undefined && (logic.files === 'all' || logic.files.includes(file)))
}
const always = (project: string) =>
  (facts.alwaysInProject[project] ?? []).map((entry) => entry.file)
const productApps = () =>
  facts.vitest
    .filter((project) => project.engine === 'chromium' && /^apps\/(?!workbench)/.test(project.root))
    .map((project) => project.name)
const twins = (result: Plan) =>
  result.engines.flatMap((entry) => entry.projects.map((run) => run.project)).sort()

/** The steps of a plan, without its reasons. */
const steps = (result: Plan) => {
  const { reasons: _reasons, full: _full, ...rest } = result
  return rest
}

describe('the plan for one change', () => {
  it('a guide: the docs site is built and checked, and the logic project and the site’s browser project run', () => {
    const result = plan(modified('docs/theming.md'), facts)
    expect(result.full).toBe(false)
    expect(result.typecheck).toEqual(['apps/docs/tsconfig.json'])
    expect(result.lint).toEqual({ eslint: [], stylelint: [], prettier: ['docs/theming.md'] })
    expect(result.inventory).toBe(false)
    // The site reads a guide as data, which vitest cannot follow, so the site's browser project
    // runs whole.
    expect(projects(result)).toEqual(['logic:files', 'docs'])
    expect(result.coverage).toBe(false)
    expect(result.builds).toEqual(['@polymorph/docs'])
    expect(result.stages).toEqual({
      site: true,
      layout: false,
      buildPackages: [],
      size: [],
      noBuild: false,
      next: false,
      astro: false,
    })
    expect(result.native).toEqual({ ios: false, android: false })
    expect(result.enginesOwed).toBe(false)
  })

  it('a page of the docs site: the site is built and checked, and the layout scan is not', () => {
    const result = plan(modified('apps/docs/src/pages/HomePage.tsx'), facts)
    expect(result.builds).toEqual(['@polymorph/docs'])
    expect(result.stages.site).toBe(true)
    expect(result.stages.layout).toBe(false)
    expect(result.reasons['stage:layout']).toBe(
      'skipped: nothing the galleries or the sample screens are drawn with changed',
    )
  })

  it('a file the galleries are drawn with: the layout scan, and both builds it reads', () => {
    const result = plan(modified('apps/docs/src/harness/Gallery.tsx'), facts)
    expect(result.builds).toEqual(['@polymorph/docs', '@polymorph/workbench'])
    expect(result.stages.site).toBe(true)
    expect(result.stages.layout).toBe(true)
    expect(result.reasons['stage:layout']).toContain('the members’ galleries are drawn with')
    expect(result.reasons['build:@polymorph/workbench']).toBe(
      'runs: the layout scan reads its build',
    )
  })

  it('one screen of an app: that app is checked, tested and built, and nothing else', () => {
    const screen = 'apps/mail/src/screens/ContactsPage.tsx'
    const result = plan(modified(screen), facts)
    expect(result.typecheck).toEqual(['apps/mail/tsconfig.json'])
    expect(result.lint).toEqual({ eslint: [screen], stylelint: [], prettier: [screen] })
    expect(result.inventory).toBe(true)
    expect(projects(result)).toEqual(['logic:files', 'mail:related'])
    expect(runOf(result, 'mail')).toEqual({ project: 'mail', files: [], related: [screen] })
    expect(heavyRun(result)).toEqual([])
    expect(result.coverage).toBe(false)
    expect(result.builds).toEqual(['@polymorph/mail'])
    expect(result.stages).toEqual({
      site: false,
      layout: false,
      buildPackages: [],
      size: [],
      noBuild: false,
      next: false,
      astro: false,
    })
    expect(result.native).toEqual({ ios: false, android: false })
    expect(result.enginesOwed).toBe(false)
    expect(twins(result)).toEqual(['mail-firefox', 'mail-webkit'])
    expect(result.engines[0]?.projects).toEqual([
      { project: 'mail-firefox', files: [], related: [screen] },
    ])
  })

  it('a recipe: every vocabulary that imports it, and every app, and the engines are owed', () => {
    const recipe = 'packages/recipes/src/controls/button.module.css'
    const result = plan(modified(recipe), facts)
    expect(result.lint).toEqual({
      eslint: ['packages/recipes'],
      stylelint: [recipe],
      prettier: [recipe],
    })
    expect(projects(result)).toEqual(
      expect.arrayContaining(
        ['ui', 'vue', 'svelte', 'solid', 'angular', 'elements', 'hosted'].map(
          (name) => `${name}:related`,
        ),
      ),
    )
    expect(projects(result)).toEqual(
      expect.arrayContaining(productApps().map((name) => `${name}:related`)),
    )
    expect(projects(result).some((name) => name.startsWith('core'))).toBe(false)
    // The recipe, and each recipe that composes from it.
    expect(runOf(result, 'ui')?.files).toEqual(always('ui'))
    expect(runOf(result, 'ui')?.related).toEqual(
      expect.arrayContaining([recipe, ...(facts.composedBy[recipe] ?? [])]),
    )
    expect(result.stages.noBuild).toBe(true)
    // The Angular members bundle their recipes, which the Angular vocabulary lists only for
    // development.
    expect(result.stages.size).toEqual(
      expect.arrayContaining(['button', 'vue-button', 'angular-button']),
    )
    expect(result.stages.buildPackages).toContain('@polymorph/angular-ui')
    expect(result.stages.size).not.toContain('runtime-engine')
    expect(result.enginesOwed).toBe(true)
    expect(result.native).toEqual({ ios: false, android: false })
  })

  it('a React member and its recipe: the React vocabulary, every app and the published builds', () => {
    const result = plan(
      modified(
        'packages/react-ui/src/controls/Button.tsx',
        'packages/recipes/src/controls/button.module.css',
      ),
      facts,
    )
    expect(projects(result)).toEqual(
      expect.arrayContaining(['logic:files', 'ui:related', 'hosted:related']),
    )
    expect(projects(result)).toEqual(
      expect.arrayContaining(productApps().map((name) => `${name}:related`)),
    )
    expect(runOf(result, 'ui')?.related).toEqual(
      expect.arrayContaining([
        'packages/react-ui/src/controls/Button.tsx',
        'packages/recipes/src/controls/button.module.css',
      ]),
    )
    expect(result.coverage).toBe(false)
    expect(result.stages.site).toBe(true)
    expect(result.stages.layout).toBe(true)
    expect(result.stages.next).toBe(true)
    expect(result.stages.astro).toBe(true)
    expect(result.stages.buildPackages).toEqual(
      expect.arrayContaining(['@polymorph/engine', '@polymorph/react', '@polymorph/react-ui']),
    )
    expect(result.enginesOwed).toBe(true)
  })

  it('a React member alone leaves the other vocabularies and the engine out', () => {
    const result = plan(modified('packages/react-ui/src/controls/Button.tsx'), facts)
    for (const project of ['core', 'vue', 'svelte', 'solid', 'angular', 'elements']) {
      expect(runOf(result, project)).toBeUndefined()
    }
    expect(result.stages.size).not.toContain('runtime-engine')
    expect(result.stages.size).toContain('button')
    expect(result.stages.noBuild).toBe(false)
    expect(result.lint.eslint).toEqual(['packages/react-ui/src/controls/Button.tsx'])
  })

  it('a description: the generated vocabularies and the elements, with the engines owed', () => {
    const description = 'packages/shells/src/members/accordion.ts'
    const result = plan(modified(description), facts)
    expect(projects(result).sort()).toEqual(
      ['angular', 'elements', 'logic', 'solid', 'svelte', 'vue']
        .map((name) => `${name}:${name === 'logic' ? 'files' : 'related'}`)
        .sort(),
    )
    for (const project of ['vue', 'svelte', 'solid', 'angular', 'elements']) {
      expect(runOf(result, project)).toEqual({
        project,
        files: always(project),
        related: [description],
      })
    }
    // The freshness law reads the description, and the other renderers' laws the registry.
    expect(heavyRun(result)).toEqual(
      expect.arrayContaining([
        'packages/shells/src/shells.test.ts',
        'packages/shells/src/solid.test.ts',
        'packages/shells/src/angular.test.ts',
      ]),
    )
    expect(heavyRun(result)).not.toContain('eval/project.test.ts')
    expect(result.builds).toEqual([])
    expect(result.coverage).toBe(false)
    expect(result.enginesOwed).toBe(true)
    expect(result.native).toEqual({ ios: false, android: false })
  })

  it('the engine: every browser project, every build, and the linters over the whole tree', () => {
    const result = plan(modified('packages/engine/src/agent/bridge.ts'), facts)
    const full = fullPlan(facts)
    expect(result.full).toBe(false)
    expect(result.vitest.slice(1)).toEqual(full.vitest.slice(1))
    // The theme does not import the engine, so a law that reads the theme alone stays out.
    expect(heavyRun(result)).not.toContain('packages/theme/src/color/resolve.test.ts')
    expect(heavyRun(result)).toContain('packages/engine/packaging.test.ts')
    expect(result.builds).toEqual(full.builds)
    expect(result.stages).toEqual(full.stages)
    expect(result.lint.eslint).toBe('all')
    expect(result.lint.stylelint).toBe('all')
    expect(result.coverage).toBe(false)
    expect(result.enginesOwed).toBe(true)
    expect(result.native).toEqual({ ios: false, android: false })
  })

  it('a convention of the engine: the browser projects run what the import graph relates to it', () => {
    const convention = 'packages/engine/src/conventions/countdown.ts'
    const result = plan(modified(convention), facts)
    expect(runOf(result, 'ui')?.related).toEqual([convention])
    expect(runOf(result, 'core')).toEqual({ project: 'core', files: [], related: [convention] })
  })

  it('a SwiftUI member: the logic laws that read the SwiftUI packages, and the iOS gate owed', () => {
    const result = plan(modified('platforms/ios/Sources/PolymorphUI/Accordion.swift'), facts)
    expect(result.typecheck).toEqual([])
    expect(projects(result)).toEqual(['logic:files'])
    expect(heavyRun(result).sort()).toEqual(
      [
        'packages/cli/starter-ios.test.ts',
        'packages/native/src/contracts.test.ts',
        'packages/spec/src/emit-swift.test.ts',
        'packages/theme/src/swift-build.test.ts',
      ].sort(),
    )
    expect(result.coverage).toBe(false)
    expect(result.builds).toEqual([])
    expect(result.stages.buildPackages).toEqual([])
    expect(result.native).toEqual({ ios: true, android: false })
    expect(result.enginesOwed).toBe(false)
    expect(result.inventory).toBe(false)
  })

  it('a spec: every renderer the conformance law runs in, the site and the workbench', () => {
    const result = plan([{ path: 'design/components/x.md', status: 'A' }], facts)
    // A spec is data the registry reads, which vitest cannot follow, so each project runs whole.
    expect(projects(result).sort()).toEqual(
      [
        'angular',
        'core',
        'docs',
        'elements',
        'hosted',
        'logic:files',
        'solid',
        'svelte',
        'ui',
        'vue',
      ].sort(),
    )
    expect(heavyRun(result)).toContain('packages/registry/src/registry.test.ts')
    expect(result.coverage).toBe(false)
    expect(result.builds).toEqual(['@polymorph/docs', '@polymorph/workbench'])
    expect(result.stages.site).toBe(true)
    expect(result.stages.layout).toBe(true)
    expect(result.stages.size).toEqual([])
    expect(result.stages.noBuild).toBe(false)
    expect(result.native).toEqual({ ios: false, android: false })
  })

  it('`vitest.config.ts` governs every step, so the plan is the full gate', () => {
    const result = plan(modified('vitest.config.ts'), facts)
    expect(result.full).toBe(true)
    expect(steps(result)).toEqual(steps(fullPlan(facts)))
  })

  it('a Vite plugin `vitest.config.ts` imports governs every step', () => {
    const result = plan(modified('packages/elements-ui/reach-through.ts'), facts)
    expect(result.full).toBe(true)
    expect(steps(result)).toEqual(steps(fullPlan(facts)))
  })

  it('every module `vitest.config.ts` imports governs, runs its projects whole, or is a named part', () => {
    const source = readFileSync(join(ROOT, 'vitest.config.ts'), 'utf8')
    const imported = [...source.matchAll(/from '(\.\.?\/[^']+)'/g)].map((match) => {
      const path = (match[1] as string).replace(/^\.\//, '')
      return ['', '.ts', '.mjs', '.js']
        .map((end) => path + end)
        .find((file) => tracked.includes(file))
    })
    expect(imported.length).toBeGreaterThan(0)
    expect(imported).not.toContain(undefined)
    const whole = facts.wholeProject.flatMap((entry) => entry.match)
    const unnamed = (imported as string[]).filter(
      (file) => !GOVERNING.has(file) && !matchesGlobs(file, whole) && !(file in CONFIG_PARTS),
    )
    expect(unnamed).toEqual([])
    for (const file of Object.keys(CONFIG_PARTS)) expect(imported).toContain(file)
  })

  it('a change to the CLI alone builds the tools after the builds their build reads', () => {
    const result = plan(modified('packages/cli/src/prerender.ts'), facts)
    const built = result.stages.buildPackages
    expect(built).toContain('@polymorph/tools')
    for (const build of PACKAGE_BUILDS) {
      if (!built.includes(build.name)) continue
      expect(
        build.after.filter((name) => !built.includes(name)),
        build.name,
      ).toEqual([])
    }
  })

  it('a folder at the root no rule names runs the full gate', () => {
    const result = plan([{ path: 'newtop/thing.txt', status: 'A' }], facts)
    expect(result.full).toBe(true)
    expect(result.reasons.full).toContain('newtop/thing.txt')
  })

  it("a script a person runs by hand, such as the README's pictures, runs the laws and nothing else", () => {
    const result = plan([{ path: 'scripts/readme-images.mjs', status: 'A' }], facts)
    expect(result.full).toBe(false)
    expect(projects(result)).toEqual(['logic:files'])
    expect(result.builds).toEqual([])
    expect(result.enginesOwed).toBe(false)
  })
})

describe('tests, fixtures and pages', () => {
  it('a browser test runs alone in its project, and the engines are owed', () => {
    const test = 'apps/mail/src/App.test.tsx'
    const result = plan(modified(test), facts)
    expect(projects(result)).toEqual(['logic:files', 'mail:files'])
    expect(runOf(result, 'mail')).toEqual({ project: 'mail', files: [test] })
    expect(heavyRun(result)).toEqual([])
    expect(result.typecheck).toEqual(['apps/mail/tsconfig.json'])
    expect(result.builds).toEqual([])
    expect(result.enginesOwed).toBe(true)
    expect(result.engines.find((entry) => entry.engine === 'webkit')?.projects).toEqual([
      { project: 'mail-webkit', files: [test] },
    ])
  })

  it('a fixture runs the browser tests that import it', () => {
    const result = plan(modified('packages/screen/fixtures/book-room.json'), facts)
    expect(result.vitest.slice(1)).toEqual([
      { project: 'core', files: ['packages/react/src/screen/screen.test.tsx'] },
      { project: 'elements', files: ['packages/elements-ui/src/screen/screen.test.ts'] },
    ])
    // A slow law that reads the run-time core reads its folder, fixtures included.
    expect(heavyRun(result)).toEqual(
      expect.arrayContaining([
        'packages/screen/packaging.test.ts',
        'packages/screen/src/streaming.test.ts',
      ]),
    )
    expect(heavyRun(result)).not.toContain('packages/vue/packaging.test.ts')
    expect(result.builds).toEqual([])
  })

  it('a package page is read by the laws only', () => {
    const result = plan(modified('packages/engine/README.md'), facts)
    expect(projects(result)).toEqual(['logic:files'])
    expect(heavyRun(result)).toEqual(['packages/engine/packaging.test.ts'])
    expect(result.typecheck).toEqual([])
    expect(result.stages.buildPackages).toEqual([])
  })

  it('a file nothing reads runs nothing', () => {
    const result = plan(modified('logos/polymorph-mark-navy.svg'), facts)
    expect(result.vitest).toEqual([])
    expect(result.typecheck).toEqual([])
    expect(result.coverage).toBe(false)
    expect(result.lint).toEqual({
      eslint: [],
      stylelint: [],
      prettier: ['logos/polymorph-mark-navy.svg'],
    })
  })

  it('a deleted file is not linted', () => {
    const result = plan([{ path: 'apps/mail/src/screens/Gone.tsx', status: 'D' }], facts)
    expect(result.lint).toEqual({ eslint: [], stylelint: [], prettier: [] })
    // Vitest cannot relate a test to a file that is gone, so the app's project runs whole.
    expect(projects(result)).toEqual(['logic:files', 'mail'])
  })

  it('the engines gate runs every twin when its runner changes', () => {
    const result = plan(modified('scripts/gate-engines.mjs'), facts)
    expect(result.enginesOwed).toBe(true)
    expect(twins(result)).toEqual(
      facts.vitest
        .filter((project) => project.engine === 'firefox' || project.engine === 'webkit')
        .map((project) => project.name)
        .sort(),
    )
  })

  it('a size fixture is measured alone', () => {
    const result = plan(modified('scripts/size/vue-button.ts'), facts)
    expect(result.stages.size).toEqual(['vue-button'])
    expect(result.stages.buildPackages).toEqual(
      expect.arrayContaining(['@polymorph/engine', '@polymorph/vue', '@polymorph/vue-ui']),
    )
    expect(result.stages.buildPackages).not.toContain('@polymorph/react-ui')
  })

  it('the routes’ budget is the site check’s, and no size fixture’s', () => {
    for (const path of ['scripts/site/route-budget.mjs', 'scripts/size/routes.json']) {
      const result = plan(modified(path), facts)
      expect(ruleOf({ path, status: 'M' }, facts).rule, path).toBe('the site check')
      expect(result.stages.site, path).toBe(true)
      expect(result.stages.size, path).toEqual([])
    }
  })
})

// Each of these plans or classifies every tracked file, which takes seconds on a loaded machine.
describe('the plan over the whole tree', { timeout: 60_000 }, () => {
  it('the union of every tracked file is the full gate', () => {
    const result = plan(modified(...tracked), facts)
    expect(result.full).toBe(true)
    expect(steps(result)).toEqual(steps(fullPlan(facts)))
  })

  it('the union of every file but the governing ones reaches every step of the full gate', () => {
    const governing = tracked.filter((path) => ruleOf({ path, status: 'M' }, facts).full)
    const result = plan(modified(...tracked.filter((path) => !governing.includes(path))), facts)
    expect(result.full).toBe(false)
    // Coverage is the one step the full gate alone runs.
    expect({ ...steps(result), coverage: true }).toEqual(steps(fullPlan(facts)))
  })

  it('every tracked file falls under a rule that names it', () => {
    const unnamed = tracked.filter((path) =>
      FALLBACK_RULES.includes(ruleOf({ path, status: 'M' }, facts).rule),
    )
    expect(unnamed).toEqual([])
  })

  it('every step of the `gate` script is a step of the plan, once', () => {
    const order = gateOrder(facts)
    expect(new Set(order).size).toBe(order.length)
    expect([...order].sort()).toEqual([...new Set(Object.values(GATE_STEPS))].sort())
  })

  it('every Chromium project tests a workspace package and has a twin on each engine', () => {
    for (const project of facts.vitest.filter((entry) => entry.engine === 'chromium')) {
      expect(projectPackages(project, facts), project.name).not.toEqual([])
      for (const engine of ['firefox', 'webkit']) {
        expect(
          facts.vitest.some((entry) => entry.base === project.name && entry.engine === engine),
          `${project.name} on ${engine}`,
        ).toBe(true)
      }
    }
  })

  it('every typecheck project checks a workspace package or a directory the plan knows', () => {
    const dirs = new Set([
      ...facts.packages.map((entry) => entry.dir),
      ...facts.loose.map((entry) => entry.dir),
    ])
    for (const project of facts.typecheck) {
      expect(
        dirs.has(project.includes('/') ? project.slice(0, project.lastIndexOf('/')) : '.'),
        project,
      ).toBe(true)
    }
  })

  it('every package `build:packages` builds and the Next.js application installs is in the workspace', () => {
    const names = new Set(facts.packages.map((entry) => entry.name))
    expect(facts.packageBuilds.filter((name) => !names.has(name))).toEqual([])
    expect(facts.nextPackages.length).toBeGreaterThan(0)
  })

  it('the Astro gate builds and its site installs workspace packages that `build:packages` builds', () => {
    const script = readFileSync(join(ROOT, 'scripts/gate-astro.mjs'), 'utf8')
    const builds = astroBuilds(script)
    expect(builds).toEqual(
      expect.arrayContaining(['@polymorph/engine', '@polymorph/react', '@polymorph/react-ui']),
    )
    expect(facts.astroPackages).toEqual(expect.arrayContaining(builds))
    expect(facts.astroPackages.filter((name) => !facts.packageBuilds.includes(name))).toEqual([])
  })

  it('the Astro gate runs for its own files and for the packages its site installs', () => {
    for (const path of ['scripts/gate-astro.mjs', 'scripts/astro-app/src/pages/index.astro']) {
      const result = plan(modified(path), facts)
      expect(result.stages.astro, path).toBe(true)
      expect(result.stages.next, path).toBe(false)
      expect(result.stages.buildPackages, path).toEqual(
        expect.arrayContaining(['@polymorph/engine', '@polymorph/react', '@polymorph/react-ui']),
      )
    }
    expect(plan(modified('packages/engine/src/agent/bridge.ts'), facts).stages.astro).toBe(true)
    expect(plan(modified('packages/cli/consumer-app.ts'), facts).stages.astro).toBe(true)
    expect(plan(modified('docs/theming.md'), facts).stages.astro).toBe(false)
  })
})

describe('the slow logic files', () => {
  it('a guide runs none of them, and the laws over docs/ run, since none of them is slow', () => {
    const result = plan(modified('docs/theming.md'), facts)
    expect(heavyRun(result)).toEqual([])
    const logic = runOf(result, 'logic')?.files
    for (const law of [
      // The site's guides: the catalogue against docs/ and every link between guides.
      'apps/docs/src/guides.test.ts',
      // No plan or ticket names in code, tests or docs.
      'packages/rules/src/plan-references.test.ts',
    ]) {
      expect(logic).toContain(law)
    }
    expect(result.stages.site).toBe(true)
  })

  it('the screen spec reference runs its freshness law, and the ladder every law that builds the registry', () => {
    expect(heavyRun(plan(modified('docs/screen-spec.md'), facts))).toEqual([
      'packages/spec/reference.test.ts',
    ])
    const ladder = heavyRun(plan(modified('docs/rules.md'), facts))
    expect(ladder).toEqual(
      expect.arrayContaining([
        'packages/registry/src/registry.test.ts',
        'packages/spec/reference.test.ts',
        'eval/project.test.ts',
      ]),
    )
    expect(ladder).not.toContain('packages/vue/packaging.test.ts')
  })

  it('an app screen runs none of them', () => {
    expect(heavyRun(plan(modified('apps/mail/src/screens/ContactsPage.tsx'), facts))).toEqual([])
    expect(heavyRun(plan(modified('apps/trips/src/screens/BookPage.tsx'), facts))).toEqual([])
  })

  it('the spec emitter runs every law over what it emits', () => {
    expect(heavyRun(plan(modified('packages/spec/src/emit.ts'), facts))).toEqual(
      expect.arrayContaining([
        'packages/spec/src/emit-swift.test.ts',
        'packages/spec/src/emit-kotlin.test.ts',
        'packages/spec/src/angular.test.ts',
        'packages/spec/src/vue.test.ts',
        'packages/spec/src/svelte.test.ts',
        'packages/spec/src/solid.test.ts',
        'packages/spec/src/elements.test.ts',
        'packages/spec/src/command.test.ts',
        'packages/spec/emit-bin.test.ts',
        'packages/spec/reference.test.ts',
      ]),
    )
  })

  it('a slow file runs when it changes, and the rest of the project runs without the others', () => {
    const file = 'packages/vue/packaging.test.ts'
    const result = plan(modified(file), facts)
    expect(heavyRun(result)).toEqual([file])
    const logic = runOf(result, 'logic')?.files as string[]
    expect(logic.length).toBe(facts.logicFiles.length - facts.heavyLogic.length + 1)
    expect(result.reasons['vitest:logic']).toContain(`${file} (it changed)`)
  })

  it('every file it lists is a test file of the logic project, once, with a reason', () => {
    const files = facts.heavyLogic.map((entry) => entry.file)
    expect(new Set(files).size).toBe(files.length)
    for (const entry of facts.heavyLogic) {
      expect(facts.logicFiles, entry.file).toContain(entry.file)
      expect(entry.reasons.length, entry.file).toBeGreaterThan(0)
      expect(
        entry.reasons.every((reason) => reason.trim().length > 0),
        entry.file,
      ).toBe(true)
      for (const name of entry.packages) {
        expect(
          facts.packages.some((candidate) => candidate.name === name),
          `${entry.file}: ${name}`,
        ).toBe(true)
      }
    }
  })

  it('every package a listed file imports, and every file outside them, is one its entry reads', () => {
    const missing: string[] = []
    for (const entry of facts.heavyLogic) {
      const dirs = entry.packages.map(
        (name) => facts.packages.find((candidate) => candidate.name === name)?.dir ?? name,
      )
      const source = readFileSync(join(ROOT, entry.file), 'utf8')
      // The file's own imports: each at the start of a line, so code inside a string is not read.
      for (const match of source.matchAll(
        /^(?:import\s[^']*?from\s*|import\s*|\}\s*from\s*)'([^']+)'/gm,
      )) {
        const specifier = match[1] as string
        const name = /^@polymorph\/[a-z-]+/.exec(specifier)?.[0]
        if (name !== undefined) {
          if (!entry.packages.includes(name)) missing.push(`${entry.file}: ${specifier}`)
          continue
        }
        if (!specifier.startsWith('.')) continue
        const path = posix.normalize(posix.join(posix.dirname(entry.file), specifier))
        const owned = dirs.some((dir) => path.startsWith(`${dir}/`))
        const read = ['', '.ts', '.mjs', '.js', '/index.ts'].some((suffix) =>
          matchesGlobs(`${path}${suffix}`, entry.paths),
        )
        if (!owned && !read) missing.push(`${entry.file}: ${specifier}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('lists, from a vitest JSON report, the slow logic files the table does not', () => {
    const report = {
      testResults: [
        { name: join(ROOT, 'packages/vue/packaging.test.ts'), startTime: 0, endTime: 30_000 },
        { name: join(ROOT, 'scripts/affected/plan.test.ts'), startTime: 0, endTime: 12_500 },
        { name: join(ROOT, 'packages/rules/src/sync.test.ts'), startTime: 0, endTime: 9_000 },
        { name: join(ROOT, 'packages/react-ui/src/laws.test.tsx'), startTime: 0, endTime: 60_000 },
      ],
    }
    expect(unlistedSlowFiles(report, ROOT, facts, 10)).toEqual([
      { file: 'scripts/affected/plan.test.ts', seconds: 12.5 },
    ])
    expect(unlistedSlowFiles(report, ROOT, facts, 5).map(({ file }) => file)).toEqual([
      'scripts/affected/plan.test.ts',
      'packages/rules/src/sync.test.ts',
    ])
  })
})

describe('the browser projects in part', () => {
  it('a stylesheet another composes from relates the tests of the members that import the other', () => {
    const composed = 'packages/recipes/src/conventions/a11y.module.css'
    const composer = 'packages/recipes/src/structure/table.module.css'
    expect(facts.composedBy[composed]).toContain(composer)
    const related = runOf(plan(modified(composed), facts), 'ui')?.related
    expect(related).toEqual(expect.arrayContaining([composed, composer]))
  })

  it('a foundation, the base layer, a mount helper or a setup file runs the projects it reaches whole', () => {
    for (const [path, project] of [
      ['packages/react/src/index.ts', 'ui'],
      ['packages/recipes/src/base.css', 'vue'],
      ['packages/vue-ui/src/mount.ts', 'vue'],
      ['packages/react-ui/src/test-setup.ts', 'ui'],
      ['apps/mail/src/test/setup.ts', 'mail'],
      ['packages/react-ui/src/overlays/toast-store.ts', 'mail'],
      ['apps/mail/src/art/understory.svg', 'mail'],
    ] as const) {
      expect(runOf(plan(modified(path), facts), project)?.files, path).toBe('all')
    }
  })

  it('a setup file is the whole of its own project only', () => {
    const result = plan(modified('packages/react-ui/src/test-setup.ts'), facts)
    expect(runOf(result, 'mail')).toEqual({
      project: 'mail',
      files: [],
      related: ['packages/react-ui/src/test-setup.ts'],
    })
  })

  it('every file the always-table lists is a test file of its project', () => {
    for (const [name, entries] of Object.entries(facts.alwaysInProject)) {
      const project = facts.vitest.find(
        (candidate) => candidate.name === name && candidate.engine === 'chromium',
      )
      expect(project, name).toBeDefined()
      for (const { file, reason } of entries) {
        expect(existsSync(join(ROOT, file)), file).toBe(true)
        expect(projectOf(file, facts.vitest)?.name, file).toBe(name)
        expect(reason.trim(), file).not.toBe('')
      }
    }
  })

  it('the always-table lists exactly the tests that read a module outside the import graph', () => {
    // A query import of a module (`./x.tsx?raw`, a glob of `*.module.css` with a query) is an edge
    // vitest does not follow, in a test or in a module a test imports. A query import of a file
    // that is not a module (`./art.svg?url`, `design/*.md?raw`) needs no entry, since a change to
    // that file runs the projects it reaches whole. A test that reads a file with `fetch` or from
    // disk is listed too, since the plan cannot tell which file it reads.
    const listed = new Set(
      Object.values(facts.alwaysInProject).flatMap((entries) => entries.map((entry) => entry.file)),
    )
    const module = '(ts|tsx|mts|cts|js|jsx|mjs|cjs|vue|svelte|css)'
    const query = new RegExp(
      `\\.${module}\\?(raw|url|inline)['"]|glob<?[^(]*\\([^)]*\\.${module}['"][^)]*query:\\s*['"]\\?(raw|url|inline)`,
      's',
    )
    const reads = /\bfetch\(|\breadFile|node:fs|\bcommands\.\w+\(/
    const browser = facts.vitest.filter((project) => project.engine === 'chromium')
    const dirs = [...new Set(browser.flatMap((project) => projectPackages(project, facts)))]
    const reading = tracked
      .filter((path) => dirs.some((dir) => path.startsWith(`${dir}/src/`)))
      .filter((path) => /\.([cm]?[jt]sx?|vue|svelte)$/.test(path) && !path.endsWith('.d.ts'))
      .filter((path) => {
        const source = readFileSync(join(ROOT, path), 'utf8')
        const test = projectOf(path, browser) !== undefined
        return query.test(source) || (test && reads.test(source))
      })
    expect(reading.sort()).toEqual([...listed].sort())
  })

  it('every setup file imports a foundation, the engine, or what the whole-project table names', () => {
    const wholeByDir = facts.packages.filter((entry) =>
      facts.wholeProject.some((rule) => matchesGlobs(`${entry.dir}/src/index.ts`, rule.match)),
    )
    const faults: string[] = []
    const visit = (file: string, seen: Set<string>) => {
      if (seen.has(file)) return
      seen.add(file)
      const source = readFileSync(join(ROOT, file), 'utf8')
      for (const match of source.matchAll(/^import\s+(?:[^'"]*\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
        const specifier = match[1] as string
        if (/^import\s+type\s/.test(match[0])) continue
        if (specifier.startsWith('.')) {
          const base = posix.normalize(posix.join(posix.dirname(file), specifier))
          const path = ['', '.ts', '.tsx']
            .map((suffix) => `${base}${suffix}`)
            .find((candidate) => existsSync(join(ROOT, candidate)))
          if (path === undefined) {
            faults.push(`${file}: ${specifier} is not on disk`)
            continue
          }
          if (!facts.wholeProject.some((rule) => matchesGlobs(path, rule.match))) {
            faults.push(`${file}: ${path}`)
          }
          visit(path, seen)
          continue
        }
        const name = /^@polymorph\/[a-z-]+/.exec(specifier)?.[0]
        if (name === undefined) continue
        if (wholeByDir.some((entry) => entry.name === name)) continue
        if (SETUP_IMPORTS[specifier] === undefined) faults.push(`${file}: ${specifier}`)
      }
    }
    for (const project of facts.vitest.filter((candidate) => candidate.engine === 'chromium')) {
      for (const setup of project.setup) visit(setup, new Set())
    }
    for (const paths of Object.values(SETUP_IMPORTS)) {
      for (const path of paths) {
        expect(existsSync(join(ROOT, path)), path).toBe(true)
        expect(
          facts.wholeProject.some((rule) => matchesGlobs(path, rule.match)),
          path,
        ).toBe(true)
      }
    }
    expect(faults).toEqual([])
  })
})

describe('the globs', () => {
  it('reads `**`, `*`, braces and a negation that takes a path back out', () => {
    expect(matchesGlobs('plugins/polymorph/.claude-plugin/plugin.json', ['plugins/**'])).toBe(true)
    expect(matchesGlobs('packages/vue/src/index.ts', ['packages/{react,vue}/**'])).toBe(true)
    expect(matchesGlobs('packages/vue/src/x.test.ts', ['packages/*/src/**', '!**/*.test.ts'])).toBe(
      false,
    )
    expect(matchesGlobs('scripts/published-ranges.mjs', ['scripts/published-*.mjs'])).toBe(true)
    expect(matchesGlobs('scripts/sub/published-ranges.mjs', ['scripts/published-*.mjs'])).toBe(
      false,
    )
    expect(
      matchesGlobs('packages/engine/src/conventions/countdown.ts', [
        'packages/engine/**',
        '!packages/engine/src/conventions/**',
      ]),
    ).toBe(false)
  })
})

describe('the hosted jobs', () => {
  it('starts only the jobs with a step to run', () => {
    expect(jobsOf(plan(modified('docs/theming.md'), facts))).toEqual({
      typecheck: true,
      lint: true,
      logic: true,
      browser: true,
      apps: true,
      packages: false,
      engines: false,
      ios: false,
      android: false,
    })
    expect(Object.values(jobsOf(fullPlan(facts))).every(Boolean)).toBe(true)
  })
})

describe('the readers', () => {
  it('reads a rename as a deletion and an addition', () => {
    expect(parseNameStatus('M\ta.ts\nA\tb.ts\nD\tc.ts\nT\td.ts\n')).toEqual([
      { path: 'a.ts', status: 'M' },
      { path: 'b.ts', status: 'A' },
      { path: 'c.ts', status: 'D' },
      { path: 'd.ts', status: 'M' },
    ])
  })

  it('expands a brace pattern into the patterns it stands for', () => {
    expect(expandBraces('{a,b}/src/**/*.test.{ts,tsx}')).toEqual([
      'a/src/**/*.test.ts',
      'a/src/**/*.test.tsx',
      'b/src/**/*.test.ts',
      'b/src/**/*.test.tsx',
    ])
  })

  it('reads the gate from its script, and the package builds from their list', () => {
    expect(gateSteps({ gate: 'pnpm a && pnpm b --x' })).toEqual(['pnpm a', 'pnpm b --x'])
    expect(packageBuilds()).toEqual(PACKAGE_BUILDS.map((build) => build.name))
    expect(packageBuilds()[0]).toBe('@polymorph/engine')
  })
})

describe('a change to the root manifest that touches only its scripts', () => {
  const manifest = (scripts: Record<string, string>) => ({ name: 'root', scripts })

  it('names the scripts that changed, and nothing when another field changed', () => {
    expect(
      changedScripts(manifest({ a: 'x', b: 'y' }), manifest({ a: 'x', b: 'z', c: 'w' })),
    ).toEqual(['b', 'c'])
    expect(
      changedScripts(manifest({ a: 'x' }), {
        ...manifest({ a: 'x' }),
        devDependencies: { v: '1' },
      }),
    ).toBeUndefined()
  })

  it('counts the gate only when its steps change, not its record of a pass', () => {
    const gate = 'pnpm typecheck && pnpm lint'
    expect(
      changedScripts(
        manifest({ gate }),
        manifest({ gate: `${gate} && node scripts/gate-record.mjs` }),
      ),
    ).toEqual([])
    expect(changedScripts(manifest({ gate }), manifest({ gate: `${gate} && pnpm size` }))).toEqual([
      'gate',
    ])
  })

  it('follows the scripts the gate runs to the end, and the scripts an install runs', () => {
    const runs = scriptsTheGateRuns(
      {
        'test:logic': 'pnpm test:coverage && pnpm run test:unmeasured',
        'test:coverage': 'vitest',
        'test:unmeasured': 'node x.mjs',
        prepare: 'pnpm registry',
        registry: 'node r.mjs',
        'emit:other': 'node y.mjs',
      },
      ['pnpm test:logic'],
    )
    expect([...runs].sort()).toEqual([
      'prepare',
      'registry',
      'test:coverage',
      'test:logic',
      'test:unmeasured',
    ])
  })

  it('runs the full gate for a script the gate runs', () => {
    const change = { path: 'package.json', status: 'M' as const, scripts: ['test:logic'] }
    expect(plan([change], facts).full).toBe(true)
  })

  it('runs the logic laws, and no native or engines gate, for a script no step runs', () => {
    const result = plan(
      [{ path: 'package.json', status: 'M', scripts: ['emit:ios-statics'] }],
      facts,
    )
    expect(result.full).toBe(false)
    expect(result.native).toEqual({ ios: false, android: false })
    expect(result.enginesOwed).toBe(false)
  })

  it("owes the iOS gate for a change to that gate's script", () => {
    const result = plan([{ path: 'package.json', status: 'M', scripts: ['gate:ios'] }], facts)
    expect(result.full).toBe(false)
    expect(result.native.ios).toBe(true)
  })

  it('runs the full gate for a manifest change it cannot read as scripts alone', () => {
    expect(plan([{ path: 'package.json', status: 'M' }], facts).full).toBe(true)
  })
})

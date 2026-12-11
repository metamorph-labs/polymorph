import { execFileSync } from 'node:child_process'

import { beforeAll, describe, expect, it } from 'vitest'

import { parseNameStatus } from './changes.ts'
import { gateSteps, packageBuilds, readFacts, ROOT } from './facts.ts'
import {
  expandBraces,
  FALLBACK_RULES,
  fullPlan,
  GATE_STEPS,
  gateOrder,
  jobsOf,
  plan,
  projectPackages,
  ruleOf,
  type Change,
  type Facts,
  type Plan,
} from './plan.ts'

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
const projects = (result: Plan) =>
  result.vitest.map((run) => (run.files === 'all' ? run.project : `${run.project}:files`))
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
  it('a guide: the docs site is built and checked, and the logic project runs', () => {
    const result = plan(modified('docs/theming.md'), facts)
    expect(result.full).toBe(false)
    expect(result.typecheck).toEqual(['apps/docs/tsconfig.json'])
    expect(result.lint).toEqual({ eslint: [], stylelint: [], prettier: ['docs/theming.md'] })
    expect(result.inventory).toBe(false)
    expect(projects(result)).toEqual(['logic'])
    expect(result.coverage).toBe(false)
    expect(result.builds).toEqual(['@polymorph/docs'])
    expect(result.stages).toEqual({
      site: true,
      layout: false,
      buildPackages: [],
      size: [],
      noBuild: false,
      next: false,
    })
    expect(result.native).toEqual({ ios: false, android: false })
    expect(result.enginesOwed).toBe(false)
  })

  it('one screen of an app: that app is checked, tested and built, and nothing else', () => {
    const screen = 'apps/mail/src/screens/ContactsPage.tsx'
    const result = plan(modified(screen), facts)
    expect(result.typecheck).toEqual(['apps/mail/tsconfig.json'])
    expect(result.lint).toEqual({ eslint: [screen], stylelint: [], prettier: [screen] })
    expect(result.inventory).toBe(true)
    expect(projects(result)).toEqual(['logic', 'mail'])
    expect(result.coverage).toBe(false)
    expect(result.builds).toEqual(['@polymorph/mail'])
    expect(result.stages).toEqual({
      site: false,
      layout: false,
      buildPackages: [],
      size: [],
      noBuild: false,
      next: false,
    })
    expect(result.native).toEqual({ ios: false, android: false })
    expect(result.enginesOwed).toBe(false)
    expect(twins(result)).toEqual(['mail-firefox', 'mail-webkit'])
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
      expect.arrayContaining(['ui', 'vue', 'svelte', 'solid', 'angular', 'elements', 'hosted']),
    )
    expect(projects(result)).toEqual(expect.arrayContaining(productApps()))
    expect(projects(result)).not.toContain('core')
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
    expect(projects(result)).toEqual(expect.arrayContaining(['logic', 'ui', 'hosted']))
    expect(projects(result)).toEqual(expect.arrayContaining(productApps()))
    expect(result.coverage).toBe(true)
    expect(result.stages.site).toBe(true)
    expect(result.stages.layout).toBe(true)
    expect(result.stages.next).toBe(true)
    expect(result.stages.buildPackages).toEqual(
      expect.arrayContaining(['@polymorph/engine', '@polymorph/react', '@polymorph/react-ui']),
    )
    expect(result.enginesOwed).toBe(true)
  })

  it('a React member alone leaves the other vocabularies and the engine out', () => {
    const result = plan(modified('packages/react-ui/src/controls/Button.tsx'), facts)
    expect(projects(result)).not.toEqual(expect.arrayContaining(['core']))
    for (const project of ['core', 'vue', 'svelte', 'solid', 'angular', 'elements']) {
      expect(projects(result)).not.toContain(project)
    }
    expect(result.stages.size).not.toContain('runtime-engine')
    expect(result.stages.size).toContain('button')
    expect(result.stages.noBuild).toBe(false)
    expect(result.lint.eslint).toEqual(['packages/react-ui/src/controls/Button.tsx'])
  })

  it('a description: the generated vocabularies and the elements, with the engines owed', () => {
    const result = plan(modified('packages/shells/src/members/accordion.ts'), facts)
    expect(projects(result).sort()).toEqual(
      ['angular', 'elements', 'logic', 'solid', 'svelte', 'vue'].sort(),
    )
    expect(result.builds).toEqual([])
    expect(result.coverage).toBe(true)
    expect(result.enginesOwed).toBe(true)
    expect(result.native).toEqual({ ios: false, android: false })
  })

  it('the engine: every browser project, every build, and the linters over the whole tree', () => {
    const result = plan(modified('packages/engine/src/agent/bridge.ts'), facts)
    const full = fullPlan(facts)
    expect(result.full).toBe(false)
    expect(result.vitest).toEqual(full.vitest)
    expect(result.builds).toEqual(full.builds)
    expect(result.stages).toEqual(full.stages)
    expect(result.lint.eslint).toBe('all')
    expect(result.lint.stylelint).toBe('all')
    expect(result.coverage).toBe(true)
    expect(result.enginesOwed).toBe(true)
    expect(result.native).toEqual({ ios: false, android: false })
  })

  it('a SwiftUI member: the logic project and coverage, and the iOS gate owed', () => {
    const result = plan(modified('platforms/ios/Sources/PolymorphUI/Accordion.swift'), facts)
    expect(result.typecheck).toEqual([])
    expect(projects(result)).toEqual(['logic'])
    expect(result.coverage).toBe(true)
    expect(result.builds).toEqual([])
    expect(result.stages.buildPackages).toEqual([])
    expect(result.native).toEqual({ ios: true, android: false })
    expect(result.enginesOwed).toBe(false)
    expect(result.inventory).toBe(false)
  })

  it('a spec: every renderer the conformance law runs in, the site and the workbench', () => {
    const result = plan([{ path: 'design/components/x.md', status: 'A' }], facts)
    expect(projects(result).sort()).toEqual(
      ['angular', 'core', 'elements', 'hosted', 'logic', 'solid', 'svelte', 'ui', 'vue'].sort(),
    )
    expect(result.coverage).toBe(true)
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

  it('a folder at the root no rule names runs the full gate', () => {
    const result = plan([{ path: 'newtop/thing.txt', status: 'A' }], facts)
    expect(result.full).toBe(true)
    expect(result.reasons.full).toContain('newtop/thing.txt')
  })
})

describe('tests, fixtures and pages', () => {
  it('a browser test runs alone in its project, and the engines are owed', () => {
    const test = 'apps/mail/src/App.test.tsx'
    const result = plan(modified(test), facts)
    expect(result.vitest).toEqual([
      { project: 'logic', files: 'all' },
      { project: 'mail', files: [test] },
    ])
    expect(result.typecheck).toEqual(['apps/mail/tsconfig.json'])
    expect(result.builds).toEqual([])
    expect(result.enginesOwed).toBe(true)
    expect(result.engines.find((entry) => entry.engine === 'webkit')?.projects).toEqual([
      { project: 'mail-webkit', files: [test] },
    ])
  })

  it('a fixture runs the browser tests that import it', () => {
    const result = plan(modified('packages/screen/fixtures/book-room.json'), facts)
    expect(result.vitest).toEqual([
      { project: 'logic', files: 'all' },
      { project: 'core', files: ['packages/react/src/screen/screen.test.tsx'] },
      { project: 'elements', files: ['packages/elements-ui/src/screen/screen.test.ts'] },
    ])
    expect(result.builds).toEqual([])
  })

  it('a package page is read by the laws only', () => {
    const result = plan(modified('packages/engine/README.md'), facts)
    expect(projects(result)).toEqual(['logic'])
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
    expect(projects(result)).toEqual(['logic', 'mail'])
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
    expect(steps(result)).toEqual(steps(fullPlan(facts)))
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
})

describe('the hosted jobs', () => {
  it('starts only the jobs with a step to run', () => {
    expect(jobsOf(plan(modified('docs/theming.md'), facts))).toEqual({
      typecheck: true,
      lint: true,
      logic: true,
      browser: false,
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

  it('reads the gate and the package builds from their scripts', () => {
    expect(gateSteps({ gate: 'pnpm a && pnpm b --x' })).toEqual(['pnpm a', 'pnpm b --x'])
    expect(
      packageBuilds({
        'build:packages': 'pnpm --filter @x/a build && pnpm --filter @x/b --fail-if-no-match build',
      }),
    ).toEqual(['@x/a', '@x/b'])
  })
})

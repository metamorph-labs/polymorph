import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { buildAngular, lockAngularDist } from '../angular/dist-lock'
import { buildAngularUi, lockAngularUiDist } from '../angular-ui/dist-lock'
import { buildEngine, lockEngineDist } from '../engine/dist-lock'
import { buildRules, lockRulesDist } from '../rules/dist-lock'
import { buildSolid, lockSolidDist } from '../solid/dist-lock'
import { buildSolidUi, lockSolidUiDist } from '../solid-ui/dist-lock'
import { buildSvelte, lockSvelteDist } from '../svelte/dist-lock'
import { buildSvelteUi, lockSvelteUiDist } from '../svelte-ui/dist-lock'
import { buildVue, lockVueDist } from '../vue/dist-lock'
import { buildVueUi, lockVueUiDist } from '../vue-ui/dist-lock'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { installNodeModules, read, ROOT, runIn } from './consumer-app'

/**
 * The starter `polymorph init --template app` writes in Vue, Svelte, Solid and
 * Angular, run for real, as `init.test.ts` runs the React one.
 *
 * Each app is written by the checkout's bin with `--no-install`, into a
 * directory outside the workspace, and installed from the packages' builds
 * with only what its `package.json` declares (`consumer-app.ts`). Then each
 * runs its own tools: its typecheck script (`vue-tsc`, `svelte-check`, `tsc`
 * with Solid's JSX types, `ngc`), ESLint with the red rules, `vite build`, and
 * its own layout test in Chromium, so a starter cannot rot. The files are held
 * as text by `src/init.test.ts` and compiled and linted as data by each
 * framework's own test (`src/vue.test.ts`, `src/frameworks.test.ts`,
 * `src/angular.test.ts`).
 *
 * The builds run under their locks, taken in the order every holder takes
 * them: a foundation before its vocabulary where a packaging test takes both
 * so (Angular), the vocabulary first where it does (Solid), and the engine and
 * the rules last. They are held until the last app has copied each `dist`.
 */

const BIN = resolve(ROOT, 'packages/cli/bin/polymorph.js')

const FRAMEWORKS = ['vue', 'svelte', 'solid', 'angular'] as const
type Framework = (typeof FRAMEWORKS)[number]

/** What each starter writes as its frame, its test and its pages, by path. */
const FILES: Readonly<Record<Framework, readonly string[]>> = {
  vue: ['src/App.vue', 'src/App.test.ts', 'src/pages/Items.vue', 'src/pages/Settings.vue'],
  svelte: [
    'src/App.svelte',
    'src/App.test.ts',
    'src/pages/Items.svelte',
    'src/pages/Settings.svelte',
  ],
  solid: ['src/App.tsx', 'src/App.test.tsx', 'src/pages/Items.tsx', 'src/pages/Settings.tsx'],
  angular: ['src/app.ts', 'src/app.test.ts', 'src/pages/items.ts', 'src/pages/settings.ts'],
}

let parent: string
const apps = {} as Record<Framework, string>
const outputs = {} as Record<Framework, string>

beforeAll(async () => {
  parent = mkdtempSync(resolve(tmpdir(), 'polymorph-starters-'))
  for (const framework of FRAMEWORKS) {
    apps[framework] = resolve(parent, `${framework}-starter`)
    const args = [`${framework}-starter`, '--framework', framework, '--template', 'app']
    outputs[framework] = execFileSync(process.execPath, [BIN, 'init', ...args, '--no-install'], {
      cwd: parent,
      stdio: 'pipe',
    }).toString()
  }

  const releases: (() => void)[] = []
  try {
    for (const lock of [
      lockAngularDist,
      lockAngularUiDist,
      lockSolidUiDist,
      lockSolidDist,
      lockVueDist,
      lockVueUiDist,
      lockSvelteDist,
      lockSvelteUiDist,
      lockEngineDist,
      lockRulesDist,
    ]) {
      releases.push(await lock('packages/cli/starters.test.ts'))
    }
    // The engine first, whose declarations the Angular packages compile against, then each
    // foundation before the vocabulary that imports it.
    for (const build of [
      buildEngine,
      buildRules,
      buildAngular,
      buildAngularUi,
      buildSolid,
      buildSolidUi,
      buildVue,
      buildVueUi,
      buildSvelte,
      buildSvelteUi,
    ]) {
      build()
    }
    for (const framework of FRAMEWORKS) {
      installNodeModules(apps[framework], 'declared', [
        resolve(ROOT, `packages/${framework}-ui/node_modules`),
        resolve(ROOT, `packages/${framework}/node_modules`),
      ])
    }
  } finally {
    for (const release of releases.reverse()) release()
  }
}, 900_000)

afterAll(() => {
  if (parent) rmSync(parent, { recursive: true, force: true })
})

/** A script of the app's manifest, run with `npx` as a package manager runs it. */
function script(app: string, name: string): { code: number; output: string } {
  const manifest = JSON.parse(read(app, 'package.json')) as { scripts: Record<string, string> }
  const [command, ...args] = (manifest.scripts[name] ?? '').split(' ')
  return runIn(app, 'npx', [command ?? '', ...args])
}

describe.each(FRAMEWORKS)('the %s starter', (framework) => {
  const inApp = (command: string, args: string[]) => runIn(apps[framework], command, args)

  it('writes the frame, two pages, the router and the layout test, and no welcome screen', () => {
    for (const file of [...FILES[framework], 'src/router.ts', 'vitest.config.ts']) {
      expect(existsSync(resolve(apps[framework], file)), file).toBe(true)
      expect(outputs[framework], file).toContain(` ${file}`)
    }
    expect(existsSync(resolve(apps[framework], 'src/screens'))).toBe(false)
  })

  it('typechecks', () => {
    const result = script(apps[framework], 'typecheck')
    expect(result.code, result.output).toBe(0)
  }, 300_000)

  it('lints clean under the red rules', () => {
    const result = inApp('npx', ['eslint', 'src'])
    expect(result.output).toBe('')
    expect(result.code).toBe(0)
  }, 120_000)

  it('builds', () => {
    const result = inApp('npx', ['vite', 'build', '--logLevel', 'warn'])
    expect(result.code, result.output).toBe(0)
    expect(read(apps[framework], 'dist/index.html')).toContain('data-system="plain"')
  }, 300_000)

  it('passes its own layout test in Chromium', () => {
    // The test runner this file runs in sets variables a second run would read as its own.
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !/^(VITEST|TEST$|NODE_ENV$)/.test(name)),
    )
    // The app's own Vitest, by its path, as `init.test.ts` runs the React starter's.
    const vitest = resolve(apps[framework], 'node_modules/vitest/vitest.mjs')
    const result = spawnSync(process.execPath, [vitest, 'run'], {
      cwd: apps[framework],
      env,
      encoding: 'utf8',
    })
    const printed = `${result.stdout}${result.stderr}`
    expect(result.status, printed).toBe(0)
    expect(printed).toMatch(/Tests {2}4 passed/)
  }, 300_000)
})

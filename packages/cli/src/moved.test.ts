import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { buildRegistry, type Registry } from '@polymorph/registry'
import * as eslintEntry from '@polymorph/rules/eslint'
import * as movedEntry from '@polymorph/rules/moved'
import * as stylelintEntry from '@polymorph/rules/stylelint'
import { Linter } from 'eslint'
import stylelint, { type Config } from 'stylelint'
import vueParser from 'vue-eslint-parser'
import { afterAll, describe, expect, it } from 'vitest'

import { applyPlan } from './apply'
import { eslintFragment, installedEslintFragment, stylelintFragment } from './emit'
import { readManifest, writeManifest } from './manifest'
import { planInstall } from './plan'
import { diffInstall } from './status'

/**
 * An app that moves to polymorph a screen at a time: `moved` in its
 * `polymorph.json` lists the files that have moved, and the lint fragments hold
 * only those, reading the list each time the lint runs. The fragments here are
 * evaluated as an app loads them, with the list read from a real project
 * directory, and given to ESLint and Stylelint.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-moved-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

let made = 0

/** A project directory holding `files`. */
function project(files: Record<string, string> = {}): string {
  made += 1
  const dir = resolve(scratch, `project-${made}`)
  mkdirSync(dir, { recursive: true })
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(resolve(dir, path)), { recursive: true })
    writeFileSync(resolve(dir, path), text)
  }
  return dir
}

const MODULES: Record<string, unknown> = {
  '@polymorph/rules/eslint': eslintEntry,
  '@polymorph/rules/moved': movedEntry,
  '@polymorph/rules/stylelint': stylelintEntry,
  'vue-eslint-parser': vueParser,
}

/** What a generated fragment exports, loaded as if it were the file at `dir`'s root. */
function load<T>(text: string, dir: string): T {
  const body = text
    .replace(
      /^import (?:(\w+)(?:, )?)?(?:\{([^}]*)\})? from '([^']+)'$/gm,
      (_, name: string | undefined, named: string | undefined, from: string) =>
        (name === undefined
          ? ''
          : `const ${name} = modules[${JSON.stringify(from)}].default ?? modules[${JSON.stringify(from)}]`) +
        (named === undefined ? '' : `\nconst {${named}} = modules[${JSON.stringify(from)}]`),
    )
    .replaceAll(
      'import.meta.url',
      JSON.stringify(pathToFileURL(resolve(dir, 'polymorph.lint.js')).href),
    )
    .replace(/^export default /m, 'return ')
  return (new Function('modules', body) as (modules: unknown) => T)(MODULES)
}

/** The rules each file breaks under the fragment, as the app's root sees them. */
function ruled(dir: string, fragment: string, files: Record<string, string>) {
  const config = load<Linter.Config[]>(fragment, dir)
  return Object.fromEntries(
    Object.entries(files).map(([path, code]) => [
      path,
      [
        ...new Set(
          new Linter({ cwd: dir })
            .verify(code, config, resolve(dir, path))
            .map((message) => message.ruleId ?? `fatal: ${message.message}`),
        ),
      ].sort(),
    ]),
  )
}

const STYLED = 'export const Form = () => <div style={{ padding: 12 }} />\n'

describe('the ESLint fragments', () => {
  it('hold only the moved files of a partly moved app, and every file without a list', () => {
    const files = { 'src/settings/Form.tsx': STYLED, 'src/Old.tsx': STYLED }
    const fragment = installedEslintFragment()
    const moved = project({ 'polymorph.json': JSON.stringify({ moved: ['src/settings/**'] }) })
    expect(ruled(moved, fragment, files)).toEqual({
      'src/settings/Form.tsx': ['polymorph/no-raw-styles'],
      'src/Old.tsx': [],
    })
    expect(ruled(project(), fragment, files)).toEqual({
      'src/settings/Form.tsx': ['polymorph/no-raw-styles'],
      'src/Old.tsx': ['polymorph/no-raw-styles'],
    })
    // The list is read each time the lint runs: listing the file holds it.
    writeFileSync(
      resolve(moved, 'polymorph.json'),
      JSON.stringify({ moved: ['src/settings/**', 'src/Old.tsx'] }),
    )
    expect(ruled(moved, fragment, files)['src/Old.tsx']).toEqual(['polymorph/no-raw-styles'])
  })

  it('hold a Vue app’s moved components and leave its old ones, styles and all', () => {
    const component = '<template>\n  <div class="card" style="padding: 12px" />\n</template>\n'
    const dir = project({ 'polymorph.json': JSON.stringify({ moved: ['src/views/Settings.vue'] }) })
    expect(
      ruled(dir, installedEslintFragment({}, { framework: 'vue' }), {
        'src/views/Settings.vue': component,
        'src/views/StockList.vue': component,
      }),
    ).toEqual({
      'src/views/Settings.vue': ['polymorph/no-raw-styles'],
      'src/views/StockList.vue': [],
    })
  })

  it('keep the vendored tree to its own rule, whatever the list holds', () => {
    const dir = project({ 'polymorph.json': JSON.stringify({ moved: ['src/**'] }) })
    expect(
      ruled(dir, eslintFragment('src/polymorph'), {
        'src/Old.tsx': STYLED,
        'src/polymorph/controls/Button.tsx': STYLED,
      }),
    ).toEqual({
      'src/Old.tsx': ['polymorph/no-raw-styles'],
      'src/polymorph/controls/Button.tsx': [],
    })
  })
})

describe('the Stylelint fragment', () => {
  const REMAKES = ':root {\n  font-size: 81.25%;\n}\n'
  const GHOST = '.a {\n  color: var(--pm-text-primry);\n}\n'

  const reported = async (dir: string, path: string, code: string) => {
    const config = load<Config>(stylelintFragment('src/polymorph', ['--pm-text-primary']), dir)
    // Stylelint matches an override's files from the directory of the config that holds it.
    const result = await stylelint.lint({
      code,
      codeFilename: resolve(dir, path),
      config,
      configBasedir: dir,
    })
    return [...new Set((result.results[0]?.warnings ?? []).map((warning) => warning.rule))]
  }

  it('holds only the moved stylesheets to the application rules', async () => {
    const dir = project({ 'polymorph.json': JSON.stringify({ moved: ['src/moved/**'] }) })
    expect(await reported(dir, 'src/moved/a.css', REMAKES)).toEqual([
      stylelintEntry.RULE_NAMES.noRootFontSize,
    ])
    expect(await reported(dir, 'src/globals.css', REMAKES)).toEqual([])
    expect(await reported(project(), 'src/globals.css', REMAKES)).toEqual([
      stylelintEntry.RULE_NAMES.noRootFontSize,
    ])
  })

  it('holds every stylesheet to the tokens that exist, moved, old or vendored', async () => {
    const dir = project({ 'polymorph.json': JSON.stringify({ moved: [] }) })
    for (const path of ['src/globals.css', 'src/polymorph/controls/button.module.css']) {
      expect(await reported(dir, path, GHOST), path).toEqual([
        stylelintEntry.RULE_NAMES.noGhostTokens,
      ])
    }
  })
})

describe('polymorph.json', () => {
  it('may hold the moved list alone, which records no install', () => {
    const dir = project({ 'polymorph.json': JSON.stringify({ moved: ['src/views/Settings.vue'] }) })
    expect(readManifest(dir)).toBeNull()
    expect(() => diffInstall(dir, ROOT, registry)).toThrow('holds only a moved list')
  })

  it('keeps the list through every install that writes it', () => {
    const moved = ['./src/settings/', 'app/invoices/new/page.tsx']
    const dir = project({
      'package.json': JSON.stringify({ name: 'app', dependencies: {} }),
      'polymorph.json': `${JSON.stringify({ moved }, null, 2)}\n`,
    })
    applyPlan(dir, ROOT, registry, planInstall(registry, ['theme:plain']))
    const written = JSON.parse(readFileSync(resolve(dir, 'polymorph.json'), 'utf8')) as {
      moved: string[]
      systems: string[]
    }
    expect(written.moved).toEqual(moved)
    expect(written.systems).toEqual(['plain'])
    expect(Object.keys(written).slice(0, 3)).toEqual(['version', 'dir', 'moved'])

    const manifest = readManifest(dir)
    if (manifest === null) throw new Error('the install recorded nothing')
    writeManifest(dir, manifest)
    expect(
      (JSON.parse(readFileSync(resolve(dir, 'polymorph.json'), 'utf8')) as { moved: string[] })
        .moved,
    ).toEqual(moved)
    expect(existsSync(resolve(dir, 'polymorph.eslint.mjs'))).toBe(true)
  })
})

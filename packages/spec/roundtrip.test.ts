import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { loadRegistry, type Registry } from '@polymorph/registry'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { emitScreen } from './src/emit'
import type { ScreenSpec } from './src/schema'
import { validateSpec } from './src/validate'

/**
 * The round trip: screens described instead of written.
 *
 * The claim is that a screen can be described instead of written. The way to
 * test that is to describe screens that already exist and check whether the
 * description holds. `design/screens/*.json` holds a support desk's screens as
 * composition. This file emits them and asks whether the vocabulary accepts
 * them, and whether the three written as a container and a view have the shape
 * a container renders.
 *
 * **Does the vocabulary accept it?** The emitted files are written into
 * `packages/spec/.emitted/` and typechecked against the real
 * `@polymorph/react-ui` with `tsconfig.emit.json`. This checks the specs against
 * the components' real types, not against a shape written for this test. A spec that named a prop
 * wrong, passed a string where an element goes, or used a variant the grid does
 * not have would fail against the component's actual types. The test needs no
 * knowledge of what `ListPage` takes.
 *
 * **Does it hold for screens not listed here?** The three below are listed by
 * hand because the question asked of them is about their container. Every other law in
 * this file globs `design/screens/` instead, because the *composer* also saves
 * there. A screen made with the mouse must validate, emit and typecheck as
 * strictly as one written by hand, and a law that names its subjects cannot
 * cover a file created after it. One `tsc` program takes the whole emitted set,
 * so coverage follows the glob and the cost stays one process.
 *
 * The emitted files are deleted afterwards and never committed, so there are
 * no generated intermediates and no freshness tests. What ships is the spec,
 * and the TSX exists only while `tsc` reads it.
 */

const ROOT = resolve(import.meta.dirname, '../..')
const SCREENS_DIR = resolve(ROOT, 'design/screens')
const EMITTED = resolve(import.meta.dirname, '.emitted')

/** The three screens written as a container and a view, and the view each spec emits. */
const SCREENS = [
  { spec: 'inbox', view: 'InboxView' },
  { spec: 'new-ticket', view: 'NewTicketView' },
  { spec: 'settings', view: 'SettingsView' },
]

/** Everything in the directory, both shipped and composer-saved. */
const EVERY = readdirSync(SCREENS_DIR)
  .filter((file) => file.endsWith('.json'))
  .sort()

const registry: Registry = loadRegistry(ROOT)

const specOf = (name: string): ScreenSpec =>
  JSON.parse(readFileSync(resolve(ROOT, `design/screens/${name}.json`), 'utf8')) as ScreenSpec

const emittedPath = (name: string) => resolve(EMITTED, `${name}.tsx`)

/** Per screen: what the validator said, and what the emitter did with it. */
const emitted = new Map<string, { faults: string[]; failed: string | null }>()

let typecheck: { code: number; output: string }

beforeAll(async () => {
  mkdirSync(EMITTED, { recursive: true })

  // The domain types a real consumer would already have, in the screen's own
  // directory. The emitted views only need them to exist.
  writeFileSync(
    resolve(EMITTED, 'tickets.ts'),
    readFileSync(resolve(import.meta.dirname, 'fixtures/tickets.ts'), 'utf8'),
  )

  for (const file of EVERY) {
    const name = file.replace(/\.json$/, '')
    const path = emittedPath(name)
    const record: { faults: string[]; failed: string | null } = { faults: [], failed: null }
    try {
      const spec = specOf(name)
      record.faults = validateSpec(registry, spec).faults.map(
        (fault) => `${fault.path}: ${fault.message}`,
      )
      writeFileSync(path, await emitScreen(spec, { filepath: path }))
    } catch (error) {
      // This law exists to catch an emitter that throws. The fault must be
      // reported clearly, and a raw parser error from inside prettier is not.
      record.failed = error instanceof Error ? error.message : String(error)
    }
    emitted.set(file, record)
  }

  try {
    execFileSync('npx', ['tsc', '--noEmit', '-p', writeProject(EMITTED)], {
      cwd: ROOT,
      stdio: 'pipe',
    })
    typecheck = { code: 0, output: '' }
  } catch (error) {
    const failure = error as { status?: number; stdout?: Buffer; stderr?: Buffer }
    typecheck = {
      code: failure.status ?? 1,
      output: `${failure.stdout?.toString() ?? ''}${failure.stderr?.toString() ?? ''}`,
    }
  }
}, 300_000)

afterAll(() => {
  rmSync(EMITTED, { recursive: true, force: true })
})

describe('every screen in design/screens/, by construction', () => {
  /*
   * The law the composer needs. A hand-listed set of names covers nothing the
   * composer saves. Such a screen would appear in the Open list and render in
   * the canvas, but no test would emit it. So the subjects are read from the
   * directory, which is the only form of this law that covers a file created
   * after the law.
   */
  it('finds the screens to check', () => {
    expect(EVERY.length, 'design/screens/ has no screens in it').toBeGreaterThanOrEqual(3)
    expect(emitted.size).toBe(EVERY.length)
  })

  for (const file of EVERY) {
    it(file, () => {
      const record = emitted.get(file)
      expect(record?.faults, `${file} is not a lawful screen spec`).toEqual([])
      expect(record?.failed, `${file} could not be emitted`).toBeNull()
    })
  }

  it('emit TSX the vocabulary’s own types accept', () => {
    // The deep check. The whole directory goes into one `tsc` program. `tsc`
    // knows what `ListPage` takes, what shape an `emptyState` has, and that
    // `<Select value={…}>` wants a string or null, and none of that has to be
    // restated here.
    expect(typecheck.output).toBe('')
    expect(typecheck.code).toBe(0)
  })
})

describe('the screens written as a container and a view', () => {
  it('produce views a container can actually render', () => {
    // Every input is a prop the container supplies, so a view with no inputs
    // would be a screen with no data. A view that binds something it was not
    // given is caught by `validateSpec`. This checks the shape: the emitted half
    // is presentational, and everything else stays in the container.
    for (const screen of SCREENS) {
      const spec = specOf(screen.spec)
      expect(spec.name, screen.spec).toBe(screen.view)
      expect(spec.inputs.length, screen.spec).toBeGreaterThan(0)
      expect(
        spec.inputs.some((input) => input.type.includes('=>')),
        `${screen.spec}: a screen with no callbacks does nothing`,
      ).toBe(true)
    }
  })
})

/**
 * A project for one `tsc` run over one scratch directory.
 *
 * `tsconfig.emit.json` holds the compiler options and no files. The `include`
 * lives here so that two spec tests running at once cannot typecheck each
 * other's half-written output. `css-modules.d.ts` is the same ambient
 * declaration the installer copies into a consumer's repository, for the same
 * reason: without it every `import styles from './x.module.css'` in the
 * vocabulary is a type error.
 */
function writeProject(directory: string): string {
  writeFileSync(
    resolve(directory, 'tsconfig.json'),
    `${JSON.stringify(
      {
        extends: '../tsconfig.emit.json',
        include: ['**/*.ts', '**/*.tsx', '../../react-ui/src/css-modules.d.ts'],
      },
      null,
      2,
    )}\n`,
  )
  return resolve(directory, 'tsconfig.json')
}

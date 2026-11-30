import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { buildRegistry } from '../../../../packages/registry/src/build'
import { emitCommand } from '../../../../packages/spec/src/command'

/**
 * The emitted screens are generated files. Each one must be what its spec in `screens/` emits
 * now, so a spec and its screen never disagree and nobody edits a screen by hand.
 * `pnpm --filter @polymorph/trips emit` writes them again. The emitter prints a screen formatted
 * as a file of its name in the directory it runs in, so run there it prints the held file's bytes.
 */

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const ROOT = resolve(APP, '../..')
const EMITTED = join(APP, 'src/screens/emitted')
const SPECS = readdirSync(join(APP, 'screens')).filter((file) => file.endsWith('.json'))
const registry = buildRegistry(ROOT)

describe('the emitted screens', () => {
  it('has a spec for every emitted screen', () => {
    const emitted = readdirSync(EMITTED).sort()
    const named = SPECS.map(
      (file) =>
        `${(JSON.parse(readFileSync(join(APP, 'screens', file), 'utf8')) as { name: string }).name}.tsx`,
    ).sort()
    expect(emitted).toEqual(named)
  })

  it.each(SPECS)('%s emits the screen the repository holds', async (file) => {
    const spec = join(APP, 'screens', file)
    const { name } = JSON.parse(readFileSync(spec, 'utf8')) as { name: string }
    const printed: string[] = []
    const complaints: string[] = []
    const code = await emitCommand({
      registry: () => registry,
      source: ROOT,
      cwd: EMITTED,
      argv: [spec],
      print: (text: string) => printed.push(text),
      complain: (line: string) => complaints.push(line),
    })
    expect(complaints).toEqual([])
    expect(code).toBe(0)
    expect(printed.join('')).toBe(readFileSync(join(EMITTED, `${name}.tsx`), 'utf8'))
  })
})

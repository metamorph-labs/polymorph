import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { format, resolveConfig } from 'prettier'
import { afterAll, describe, expect, it } from 'vitest'

import { buildRegistry } from '../../../../packages/registry/src/build'
import { emitCommand } from '../../../../packages/spec/src/command'

/**
 * The emitted screens are generated files. Each one must be what its spec in `screens/` emits
 * now, so a spec and its screen never disagree and nobody edits a screen by hand.
 * `pnpm --filter @polymorph/trips emit` writes them again. That script formats what the emitter
 * wrote, because the repository's lint reads every source file, so the comparison formats too.
 */

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const ROOT = resolve(APP, '../..')
const SPECS = readdirSync(join(APP, 'screens')).filter((file) => file.endsWith('.json'))
const scratch = mkdtempSync(join(tmpdir(), 'trips-emit-'))
const registry = buildRegistry(ROOT)

afterAll(() => rmSync(scratch, { recursive: true, force: true }))

describe('the emitted screens', () => {
  it('has a spec for every emitted screen', () => {
    const emitted = readdirSync(join(APP, 'src/screens/emitted')).sort()
    const named = SPECS.map(
      (file) =>
        `${(JSON.parse(readFileSync(join(APP, 'screens', file), 'utf8')) as { name: string }).name}.tsx`,
    ).sort()
    expect(emitted).toEqual(named)
  })

  it.each(SPECS)('%s emits the screen the repository holds', async (file) => {
    const spec = join(APP, 'screens', file)
    const { name } = JSON.parse(readFileSync(spec, 'utf8')) as { name: string }
    const out = join(scratch, `${name}.tsx`)
    const complaints: string[] = []
    const code = await emitCommand({
      registry: () => registry,
      source: ROOT,
      cwd: ROOT,
      argv: [spec, out],
      print: () => undefined,
      complain: (line: string) => complaints.push(line),
    })
    expect(complaints.filter((line) => !line.startsWith('emit:'))).toEqual([])
    expect(code).toBe(0)
    const held = join(APP, 'src/screens/emitted', `${name}.tsx`)
    const options = await resolveConfig(join(ROOT, 'package.json'))
    const formatted = await format(readFileSync(out, 'utf8'), { ...options, parser: 'typescript' })
    expect(formatted).toBe(readFileSync(held, 'utf8'))
  })
})

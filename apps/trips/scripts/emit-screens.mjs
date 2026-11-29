#!/usr/bin/env node
/**
 * Emits every screen spec in `apps/trips/screens/` into `apps/trips/src/screens/emitted/`, through
 * the repository's `pnpm emit`, and formats each one. Run it after changing a spec: `pnpm --filter @polymorph/trips emit`.
 * `src/screens/emitted.test.ts` fails when a file here differs from what its spec emits.
 */
import { spawnSync } from 'node:child_process'
import process from 'node:process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { format, resolveConfig } from 'prettier'

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const root = resolve(app, '../..')
const emit = resolve(root, 'packages/spec/bin/emit.js')
// The emitter's own layout is not Prettier's, and the repository's lint reads these files.
const options = await resolveConfig(resolve(root, 'package.json'))

let failed = false
for (const file of readdirSync(resolve(app, 'screens')).sort()) {
  if (!file.endsWith('.json')) continue
  const spec = resolve(app, 'screens', file)
  const { name } = JSON.parse(readFileSync(spec, 'utf8'))
  const out = resolve(app, 'src/screens/emitted', `${name}.tsx`)
  const run = spawnSync(process.execPath, [emit, spec, out], { cwd: root, stdio: 'inherit' })
  if (run.status !== 0) {
    failed = true
    continue
  }
  writeFileSync(out, await format(readFileSync(out, 'utf8'), { ...options, parser: 'typescript' }))
}
process.exitCode = failed ? 1 : 0

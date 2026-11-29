#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createJiti } from 'jiti'

/**
 * `pnpm native:lint [--check]` writes the tables the native red rules read
 * from `design/icons.json`: which role each SF Symbol and each Compose icon
 * vector draws, each role's name in `PMIconRole`, and the roles a trailing
 * icon may take. The Swift tool's table goes into
 * `platforms/ios/Lint/Sources/PolymorphLintRules/Generated/`, the Android Lint
 * checks' into `platforms/android/lint/src/generated/kotlin/`.
 *
 * `--check` writes nothing and exits non-zero when a table on disk differs;
 * the law in `packages/native/src/lint.test.ts` runs the same comparison
 * inside the suite.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

const args = process.argv.slice(2)
const check = args.includes('--check')
if (args.some((arg) => arg !== '--check')) {
  console.error('usage: pnpm native:lint [--check]')
  process.exit(1)
}

const jiti = createJiti(import.meta.url)
const { lintTables } = await jiti.import(resolve(ROOT, 'packages/native/src/lint.ts'))

const stale = []
for (const [path, text] of Object.entries(lintTables(ROOT))) {
  const file = resolve(ROOT, path)
  const current = existsSync(file) ? readFileSync(file, 'utf8') : undefined
  if (current === text) continue
  stale.push(path)
  if (!check) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
}

if (check && stale.length > 0) {
  console.error(`native-lint: stale, run \`pnpm native:lint\`:\n  ${stale.join('\n  ')}`)
  process.exit(1)
}
console.error(
  stale.length === 0
    ? 'native-lint: every table is current'
    : `native-lint: wrote ${stale.join(', ')}`,
)

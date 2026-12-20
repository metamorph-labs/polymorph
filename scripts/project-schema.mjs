#!/usr/bin/env node
import console from 'node:console'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

import { createJiti } from 'jiti'

/**
 * `pnpm project:schema` writes the project format's JSON Schemas, `packages/project/schema/`, from
 * the shapes the project checker reads (`packages/project/src/schema.ts`); `--check` writes
 * nothing and exits non-zero when a file differs from what the shapes say now.
 * `packages/project/src/schema.test.ts` holds the same.
 */

const ROOT = resolve(import.meta.dirname, '..')
const jiti = createJiti(import.meta.url)
const { SCHEMA_DIR, schemaFiles } = await jiti.import(
  resolve(ROOT, 'packages/project/src/schema.ts'),
)

const dir = resolve(ROOT, SCHEMA_DIR)
const files = schemaFiles()
const read = (name) => {
  try {
    return readFileSync(resolve(dir, name), 'utf8')
  } catch {
    return null
  }
}
let present = []
try {
  present = readdirSync(dir).filter((name) => name.endsWith('.schema.json'))
} catch {
  present = []
}
const stale = [
  ...[...files].filter(([name, text]) => read(name) !== text).map(([name]) => name),
  ...present.filter((name) => !files.has(name)),
]
if (stale.length === 0) process.exit(0)
if (process.argv.includes('--check')) {
  console.error(
    `project:schema: ${stale.map((name) => `${SCHEMA_DIR}/${name}`).join(', ')} out of date — run \`pnpm project:schema\``,
  )
  process.exit(1)
}
mkdirSync(dir, { recursive: true })
for (const name of present) if (!files.has(name)) rmSync(resolve(dir, name))
for (const [name, text] of files) writeFileSync(resolve(dir, name), text)
console.error(`project:schema: ${stale.map((name) => `${SCHEMA_DIR}/${name}`).join(', ')}`)

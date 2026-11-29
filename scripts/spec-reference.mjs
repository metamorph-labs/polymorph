#!/usr/bin/env node
import console from 'node:console'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

import { createJiti } from 'jiti'

/**
 * `pnpm spec:reference` writes the screen spec's reference, `docs/screen-spec.md`, from the
 * format itself (`packages/spec/src/reference.ts`); `--check` writes nothing and exits non-zero
 * when the file differs from what the format says now. `packages/spec/reference.test.ts` holds
 * the same.
 */

const ROOT = resolve(import.meta.dirname, '..')
const jiti = createJiti(import.meta.url)
const { buildRegistry } = await jiti.import(resolve(ROOT, 'packages/registry/src/build.ts'))
const { readNativePackage } = await jiti.import(resolve(ROOT, 'packages/spec/src/index.ts'))
const { REFERENCE_PATH, renderReference } = await jiti.import(
  resolve(ROOT, 'packages/spec/src/reference.ts'),
)

const text = await renderReference({
  registry: buildRegistry(ROOT),
  ios: readNativePackage(ROOT, 'ios'),
  android: readNativePackage(ROOT, 'android'),
})
const target = resolve(ROOT, REFERENCE_PATH)
let current = null
try {
  current = readFileSync(target, 'utf8')
} catch {
  current = null
}
if (current === text) process.exit(0)
if (process.argv.includes('--check')) {
  console.error(`spec:reference: ${REFERENCE_PATH} is out of date — run \`pnpm spec:reference\``)
  process.exit(1)
}
writeFileSync(target, text)
console.error(`spec:reference: ${REFERENCE_PATH}`)

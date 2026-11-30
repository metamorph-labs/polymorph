#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createJiti } from 'jiti'

/**
 * `node packages/native/bin/chart-vectors.js [--check]` writes the chart
 * engine's numbers as vectors (`packages/native/src/chart-vectors.ts`) into
 * `platforms/android/ui/src/test/fixtures/chart-vectors.json`, which the
 * Compose members' `ChartMathTest` holds their port of the engine to.
 * `--check` writes nothing and exits non-zero when the file differs; the
 * freshness law (`packages/native/src/chart-vectors.test.ts`) runs the same
 * comparison inside the suite.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

const args = process.argv.slice(2)
const check = args.includes('--check')
if (args.some((arg) => arg !== '--check')) {
  console.error('usage: node packages/native/bin/chart-vectors.js [--check]')
  process.exit(1)
}

const jiti = createJiti(import.meta.url)
const { CHART_VECTORS_PATH, chartVectorsText } = await jiti.import('../src/chart-vectors.ts')
const path = resolve(ROOT, CHART_VECTORS_PATH)
const text = chartVectorsText()
let current = null
try {
  current = readFileSync(path, 'utf8')
} catch {
  current = null
}
if (check) {
  if (current !== text) {
    console.error(
      `chart-vectors: ${CHART_VECTORS_PATH} differs from what the engine gives — run node packages/native/bin/chart-vectors.js`,
    )
    process.exit(1)
  }
  console.log(`chart-vectors: ${CHART_VECTORS_PATH} is current`)
} else {
  writeFileSync(path, text)
  console.log(`chart-vectors: ${text.length} chars written to ${CHART_VECTORS_PATH}`)
}

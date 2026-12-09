#!/usr/bin/env node
/**
 * Writes `Resources/data.json`, Brindle's seed for iOS, from the web app's seed
 * (`apps/wiki/src/data/seed.ts`). The web seed is built against a fixed instant,
 * and every date in it is written as an offset from that day, so the app
 * resolves the same wiki against the day it is opened on:
 *
 * - a moment (a version, a comment, a review, an archive, a draft) is a whole
 *   number of minutes from the start of today;
 * - a person's day of joining is a whole number of days from today.
 *
 * Every other value, and every field's name, is the web seed's. The seed reads
 * its pages as raw text files, which Vite's module loader reads.
 *
 * Run it from the repository's root, then format the file:
 *
 *   node platforms/ios/Examples/Brindle/seed.mjs
 *   pnpm exec prettier --write platforms/ios/Examples/Brindle/Resources/data.json
 */

import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'

import { createServer } from 'vite'

process.env.TZ = 'UTC'

const ROOT = resolve(import.meta.dirname, '../../../..')
const TODAY = '2026-01-14'
const NOW = `${TODAY}T12:00:00.000Z`
const midnight = Date.parse(`${TODAY}T00:00:00Z`)
const MOMENTS = new Set([
  'at',
  'createdAt',
  'updatedAt',
  'reviewedAt',
  'archivedAt',
  'resolvedAt',
  'savedAt',
])

/** Minutes from the start of the fixed day to an ISO moment. */
const minutes = (moment) => Math.round((Date.parse(moment) - midnight) / 60_000)

/** Days from the fixed day to an ISO day. */
const days = (day) => Math.round((Date.parse(`${day}T00:00:00Z`) - midnight) / 86_400_000)

/** The data with each moment and day written as an offset. */
function offsets(value) {
  if (Array.isArray(value)) return value.map(offsets)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      if (typeof item === 'string' && MOMENTS.has(key)) return [key, minutes(item)]
      if (typeof item === 'string' && key === 'joined') return [key, days(item)]
      return [key, offsets(item)]
    }),
  )
}

const server = await createServer({
  configFile: false,
  root: resolve(ROOT, 'apps/wiki'),
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
})
try {
  const { buildSeed } = await server.ssrLoadModule(resolve(ROOT, 'apps/wiki/src/data/seed.ts'))
  const { ACCOUNT_IDS } = await server.ssrLoadModule(resolve(ROOT, 'apps/wiki/src/data/cast.ts'))
  const { now: _now, ...seed } = buildSeed(NOW)
  const out = offsets({ ...seed, accountIds: ACCOUNT_IDS })
  writeFileSync(
    join(import.meta.dirname, 'Resources/data.json'),
    `${JSON.stringify(out, null, 2)}\n`,
  )
} finally {
  await server.close()
}
process.exit(0)

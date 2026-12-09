#!/usr/bin/env node
// Writes `core/src/main/resources/nightjar/data.json.txt` from the web app's seed
// (`apps/ops/src/data/seed.ts` and `catalog.ts`), built against one fixed moment.
// Every moment in it becomes its offset from that moment in milliseconds, so the
// app resolves them against the moment it is first opened: a deploy that started
// 26 minutes before the seed was written started 26 minutes before the launch.
//
// Run it from the repository root: `TZ=UTC node platforms/android/examples/nightjar/seed.mjs`.
// The seed places releases in working hours of the local day, so UTC keeps them
// where the web's tests expect them.

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

import { createJiti } from 'jiti'

if (process.env.TZ !== 'UTC') {
  console.error('seed.mjs: run it with TZ=UTC, so the moments keep their hours')
  process.exit(1)
}

const ROOT = resolve(import.meta.dirname, '../../../..')
const NOW = Date.parse('2026-12-09T15:00:00Z')
const jiti = createJiti(import.meta.url)
const state = await jiti.import(resolve(ROOT, 'apps/ops/src/state/state.ts'))
const catalog = await jiti.import(resolve(ROOT, 'apps/ops/src/data/catalog.ts'))

const MOMENTS = new Set([
  'startedAt',
  'pausedAt',
  'cancelledAt',
  'builtAt',
  'resolvedAt',
  'at',
  'createdAt',
  'lastUsedAt',
  'expiresAt',
  'mutedUntil',
])

/** The value with each moment written as its offset from `NOW`. */
function offsets(value) {
  if (Array.isArray(value)) return value.map(offsets)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      MOMENTS.has(key) && typeof item === 'number' ? item - NOW : offsets(item),
    ]),
  )
}

const seeded = state.seedState(NOW)
const data = {
  people: catalog.PEOPLE,
  services: catalog.SERVICES,
  zones: catalog.ZONES,
  channels: catalog.CHANNELS,
  scopes: catalog.SCOPES,
  releases: offsets(state.releasesOf(seeded)),
  deploys: offsets(seeded.deploys),
  incidents: offsets(seeded.incidents),
  rules: offsets(seeded.rules),
  tokens: offsets(seeded.tokens),
  audit: offsets(seeded.audit),
  serial: seeded.serial,
}
const target = resolve(import.meta.dirname, 'core/src/main/resources/nightjar/data.json.txt')
writeFileSync(target, `${JSON.stringify(data)}\n`)
console.error(
  `seed.mjs: ${data.deploys.length} deploys, ${data.audit.length} audit events -> ${target}`,
)

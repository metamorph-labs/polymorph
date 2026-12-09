#!/usr/bin/env node
// Writes `core/src/main/resources/cairn/data.json.txt` from the web app's seed
// (`apps/tracker/src/data/seed.ts`), built against one fixed day. Every date in
// it becomes an offset from that day, so the app resolves them against the day
// it is opened: a day is a whole number of days (`due`, a cycle's `start`), a
// moment a whole number of minutes from that day's midnight (`createdAt`, `at`).
//
// Run it from the repository root: `TZ=UTC node platforms/android/examples/cairn/seed.mjs`.
// The seed writes moments in the local time zone, so UTC keeps a comment written
// at ten in the morning at ten in the morning.

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

import { createJiti } from 'jiti'

if (process.env.TZ !== 'UTC') {
  console.error('seed.mjs: run it with TZ=UTC, so the moments keep their hours')
  process.exit(1)
}

const ROOT = resolve(import.meta.dirname, '../../../..')
const TODAY = '2026-12-09'
const jiti = createJiti(import.meta.url)
const { buildData } = await jiti.import(resolve(ROOT, 'apps/tracker/src/data/seed.ts'))

const DAY_MS = 86_400_000
const midnight = Date.parse(`${TODAY}T00:00:00Z`)
const DAYS = new Set(['start', 'end', 'startedOn', 'due'])
const MOMENTS = new Set(['createdAt', 'updatedAt', 'completedAt', 'at'])

const dayOffset = (day) => Math.round((Date.parse(`${day}T00:00:00Z`) - midnight) / DAY_MS)
const minuteOffset = (moment) => Math.round((Date.parse(moment) - midnight) / 60_000)

/** The data with each date written as its offset. A filter's `due` is a word, and stays one. */
function offsets(value, inFilters = false) {
  if (Array.isArray(value)) return value.map((item) => offsets(item, inFilters))
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      if (typeof item === 'string' && !inFilters && DAYS.has(key)) return [key, dayOffset(item)]
      if (typeof item === 'string' && MOMENTS.has(key)) return [key, minuteOffset(item)]
      return [key, offsets(item, inFilters || key === 'filters')]
    }),
  )
}

const { today: _today, ...data } = buildData(TODAY)
const target = resolve(import.meta.dirname, 'core/src/main/resources/cairn/data.json.txt')
writeFileSync(target, `${JSON.stringify(offsets(data))}\n`)
console.error(`seed.mjs: ${data.issues.length} issues -> ${target}`)

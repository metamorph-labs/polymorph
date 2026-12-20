#!/usr/bin/env node
// Writes `core/src/main/resources/fernlight/data.json.txt` from the web app's
// seed (`apps/fernlight/src/data/seed.ts`), built against one fixed instant. Every
// instant in it becomes a whole number of minutes before that instant (a
// negative number for one after it), and a person's day of joining a whole
// number of days before it, so the app resolves them against the moment it is
// opened and the studio is always current.
//
// Run it from the repository root: `node platforms/android/examples/fernlight/seed.mjs`.
// The seed imports JSON and the engine's rich-text module, which Vite's module
// loader reads.

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

import { createServer } from 'vite'

const ROOT = resolve(import.meta.dirname, '../../../..')
const WEB = resolve(ROOT, 'apps/fernlight')
const NOW = '2026-12-09T12:00:00.000Z'
const now = Date.parse(NOW)

const server = await createServer({
  configFile: false,
  root: WEB,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
})
try {
  const seedModule = await server.ssrLoadModule(resolve(WEB, 'src/data/seed.ts'))
  const { SHOW } = await server.ssrLoadModule(resolve(WEB, 'src/data/show.ts'))
  const seed = seedModule.buildSeed(NOW)

  const MOMENTS = new Set([
    'at',
    'addedAt',
    'takenAt',
    'deletedAt',
    'publishAt',
    'publishedAt',
    'createdAt',
    'updatedAt',
  ])
  const ago = (moment) => Math.round((now - Date.parse(moment)) / 60_000)
  const daysAgo = (day) => Math.round((now - Date.parse(`${day}T12:00:00Z`)) / 86_400_000)

  /** The data with each instant written as minutes before `NOW`. A null instant stays null. */
  function offsets(value) {
    if (Array.isArray(value)) return value.map(offsets)
    if (value === null || typeof value !== 'object') return value
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => {
        if (typeof item === 'string' && MOMENTS.has(key)) return [`${key}Ago`, ago(item)]
        if (item === null && MOMENTS.has(key)) return [`${key}Ago`, null]
        if (typeof item === 'string' && key === 'joined') return ['joinedDaysAgo', daysAgo(item)]
        return [key, offsets(item)]
      }),
    )
  }

  const data = {
    show: SHOW,
    defaultAccent: seedModule.DEFAULT_ACCENT,
    lostPicture: seedModule.LOST_PICTURE,
    flakyEpisode: seedModule.FLAKY_EPISODE,
    preferences: seedModule.DEFAULT_PREFERENCES,
    ...offsets(seed),
  }
  const target = resolve(import.meta.dirname, 'core/src/main/resources/fernlight/data.json.txt')
  writeFileSync(target, `${JSON.stringify(data)}\n`)
  console.error(
    `seed.mjs: ${seed.pictures.length} pictures, ${seed.albums.length} albums, ${seed.episodes.length} episodes -> ${target}`,
  )
} finally {
  await server.close()
}
process.exit(0)

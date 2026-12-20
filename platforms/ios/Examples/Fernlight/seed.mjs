#!/usr/bin/env node
/**
 * Writes Fernlight's seed for iOS from the web app's (`apps/fernlight/src/data/seed.ts`), and the
 * asset catalog of its pictures from the web's drawings (`apps/fernlight/src/art/*.svg`).
 *
 * The web seed is built against one fixed instant. Every instant in it is written as a whole
 * number of minutes before that instant (`…Ago`, negative for one after it), and a person's day of
 * joining as a whole number of days before it, so the app resolves them against the moment it
 * opens and the studio is always current. Every other value, and every field's name, is the web
 * seed's.
 *
 * Run it from the repository's root, then format the data:
 *
 *   node platforms/ios/Examples/Fernlight/seed.mjs
 *   pnpm exec prettier --write platforms/ios/Examples/Fernlight/Resources/data.json
 *
 * The seed imports JSON and the engine's rich-text module, which Vite's module loader reads.
 */

import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'

import { createServer } from 'vite'

const ROOT = resolve(import.meta.dirname, '../../../..')
const WEB = resolve(ROOT, 'apps/fernlight')
const NOW = '2026-12-09T12:00:00.000Z'
const now = Date.parse(NOW)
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

/** Minutes before `NOW` to an ISO instant. */
const ago = (moment) => Math.round((now - Date.parse(moment)) / 60_000)

/** Days before `NOW` to an ISO day. */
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
  const data = {
    show: SHOW,
    defaultAccent: seedModule.DEFAULT_ACCENT,
    lostPicture: seedModule.LOST_PICTURE,
    flakyEpisode: seedModule.FLAKY_EPISODE,
    preferences: seedModule.DEFAULT_PREFERENCES,
    ...offsets(seed),
  }
  writeFileSync(
    join(import.meta.dirname, 'Resources/data.json'),
    `${JSON.stringify(data, null, 2)}\n`,
  )
} finally {
  await server.close()
}

// Each drawing is an image set of its own, kept as a vector.
const art = resolve(WEB, 'src/art')
const catalog = join(import.meta.dirname, 'Resources/Pictures.xcassets')
rmSync(catalog, { recursive: true, force: true })
mkdirSync(catalog, { recursive: true })
const info = { author: 'xcode', version: 1 }
writeFileSync(join(catalog, 'Contents.json'), `${JSON.stringify({ info }, null, 2)}\n`)
for (const file of readdirSync(art).filter((name) => name.endsWith('.svg'))) {
  const key = file.slice(0, -'.svg'.length)
  const set = join(catalog, `${key}.imageset`)
  mkdirSync(set)
  copyFileSync(join(art, file), join(set, file))
  const contents = {
    images: [{ filename: file, idiom: 'universal' }],
    info,
    properties: { 'preserves-vector-representation': true },
  }
  writeFileSync(join(set, 'Contents.json'), `${JSON.stringify(contents, null, 2)}\n`)
}
process.exit(0)

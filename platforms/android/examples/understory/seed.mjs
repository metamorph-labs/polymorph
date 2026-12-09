#!/usr/bin/env node
// Writes `core/src/main/resources/understory/data.json.txt` from the web app's seed
// (`apps/research/src/data/seed.ts`) and its playbooks (`playbooks.ts`), built
// against one fixed instant. Every instant becomes a whole number of minutes before
// that instant (`atAgo`), so the app resolves them against the moment it is opened
// and the workspace is always a few days old. The web's words for a browser are
// written for a phone.
//
// Run it from the repository root: `node platforms/android/examples/understory/seed.mjs`.

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

import { createServer } from 'vite'

const ROOT = resolve(import.meta.dirname, '../../../..')
const NOW = '2026-12-09T12:00:00.000Z'
const now = Date.parse(NOW)

const server = await createServer({
  configFile: false,
  root: resolve(ROOT, 'apps/research'),
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
})
try {
  const { buildSeed } = await server.ssrLoadModule(resolve(ROOT, 'apps/research/src/data/seed.ts'))
  const { PLAYBOOKS } = await server.ssrLoadModule(
    resolve(ROOT, 'apps/research/src/data/playbooks.ts'),
  )
  const seed = buildSeed(NOW)

  const MOMENTS = new Set(['at', 'createdAt', 'updatedAt', 'addedAt', 'archivedAt'])
  const ago = (moment) => Math.round((now - Date.parse(moment)) / 60_000)

  /** The data with each instant written as minutes before `NOW`. A null instant stays null. */
  function offsets(value) {
    if (Array.isArray(value)) return value.map(offsets)
    if (value === null || typeof value !== 'object') return value
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => {
        if (typeof item === 'string' && MOMENTS.has(key)) return [`${key}Ago`, ago(item)]
        if (item === null && MOMENTS.has(key)) return [`${key}Ago`, null]
        return [key, offsets(item)]
      }),
    )
  }

  // A screen's spec is kept as its text, as an artifact version holds it.
  const playbooks = PLAYBOOKS.map((playbook) => ({
    ...playbook,
    screen: { ...playbook.screen, spec: `${JSON.stringify(playbook.screen.spec, null, 2)}\n` },
  }))

  const text = JSON.stringify(offsets({ ...seed, playbooks }))
    .replaceAll('nothing leaves your browser', 'nothing leaves this phone')
    .replaceAll('Nothing leaves your browser', 'Nothing leaves this phone')
    .replaceAll('Nothing left your browser', 'Nothing left this phone')
    .replaceAll('leaves your browser', 'leaves this phone')
    .replaceAll('in the browser', 'on this phone')
  const target = resolve(import.meta.dirname, 'core/src/main/resources/understory/data.json.txt')
  writeFileSync(target, `${text}\n`)
  console.error(
    `seed.mjs: ${seed.projects.length} projects, ${seed.sources.length} sources, ${seed.conversations.length} conversations, ${seed.artifacts.length} artifacts -> ${target}`,
  )
} finally {
  await server.close()
}
process.exit(0)

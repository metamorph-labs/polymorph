#!/usr/bin/env node
// Writes `core/src/main/resources/fennel/data.json.txt` from the web app's seed
// and content (`apps/landing/src/data/` and `src/content/site.ts`), built against
// one fixed instant. Every instant in it becomes a whole number of minutes before
// that instant, and every day a whole number of days before it, so the app
// resolves them against the moment it is opened and the account is always current.
//
// Run it from the repository root: `node platforms/android/examples/fennel/seed.mjs`.

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { createServer } from 'vite'

const ROOT = resolve(import.meta.dirname, '../../../..')
const WEB = resolve(ROOT, 'apps/landing')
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
  const load = (path) => server.ssrLoadModule(resolve(WEB, path))
  const seed = await load('src/data/seed.ts')
  const plans = await load('src/data/plans.ts')
  const { COUNTRIES } = await load('src/data/countries.ts')
  const site = await load('src/content/site.ts')

  const MOMENTS = new Set(['at', 'sentAt', 'paidAt', 'createdAt'])
  const DAYS = new Set(['issued', 'due'])
  const ago = (moment) => Math.round((now - Date.parse(moment)) / 60_000)
  const daysAgo = (day) => Math.round((now - Date.parse(`${day}T12:00:00Z`)) / 86_400_000)

  /** The data with each instant as minutes before `NOW` and each day as days before it. */
  function offsets(value) {
    if (Array.isArray(value)) return value.map(offsets)
    if (value === null || typeof value !== 'object') return value
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => {
        if (MOMENTS.has(key)) return [`${key}Ago`, item === null ? null : ago(item)]
        if (DAYS.has(key)) return [`${key}DaysAgo`, daysAgo(item)]
        return [key, offsets(item)]
      }),
    )
  }

  const account = seed.demoAccount(NOW)
  const data = {
    demo: { email: seed.DEMO_EMAIL, password: seed.DEMO_PASSWORD, account: offsets(account) },
    plans: plans.PLANS,
    comparison: plans.COMPARISON,
    countries: COUNTRIES,
    features: site.FEATURES.map(({ id, name, title, body, points, picture }) => ({
      id,
      name,
      title,
      body,
      points,
      picture,
    })),
    quotes: site.QUOTES,
    faqs: site.FAQS,
    numbers: site.NUMBERS,
  }
  const out = resolve(import.meta.dirname, 'core/src/main/resources/fennel/data.json.txt')
  writeFileSync(out, `${JSON.stringify(data, null, 1)}\n`)
  console.error(
    `seed.mjs: ${account.invoices.length} invoices, ${account.clients.length} clients -> ${out}`,
  )
} finally {
  await server.close()
}

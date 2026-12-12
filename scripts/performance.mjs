#!/usr/bin/env node
/**
 * An on-demand browser benchmark for representative expensive members.
 *
 * This is deliberately not a gate: paint timing and heap vary with the host. `pnpm performance`
 * reports medians for a 250-row DataTable and a 10,000-item VirtualList and writes the raw runs
 * below `.local/performance/`. Deterministic bundle and request budgets remain in `pnpm size`.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, extname, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import react from '@vitejs/plugin-react'
import { chromium } from 'playwright'
import { build } from 'vite'

import { polymorphTheme } from '../packages/engine/dist/vite.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const RUNS_AT = process.argv.indexOf('--runs')
const runs = RUNS_AT === -1 ? 3 : Number(process.argv[RUNS_AT + 1])

if (process.argv.includes('--help')) {
  console.log('Usage: pnpm performance [--runs <positive integer>]')
  process.exit(0)
}
if (!Number.isInteger(runs) || runs < 1) {
  console.error('performance: --runs must be a positive integer')
  process.exit(1)
}

const dist = (path) => resolve(ROOT, 'packages', path)
const fromVocabulary = createRequire(dist('react-ui/package.json'))
const packageDir = (name) => realpathSync(dirname(fromVocabulary.resolve(`${name}/package.json`)))
const alias = [
  { find: /^@polymorph\/engine$/, replacement: dist('engine/dist/index.js') },
  { find: /^@polymorph\/engine\/agent$/, replacement: dist('engine/dist/agent.js') },
  { find: /^@polymorph\/react$/, replacement: dist('react/dist/index.js') },
  { find: /^@polymorph\/react-ui$/, replacement: dist('react-ui/dist/index.js') },
  { find: /^react-dom(\/.*)?$/, replacement: `${packageDir('react-dom')}$1` },
  { find: /^react(\/.*)?$/, replacement: `${packageDir('react')}$1` },
]

const output = await build({
  configFile: false,
  root: ROOT,
  logLevel: 'silent',
  mode: 'production',
  plugins: [
    react(),
    polymorphTheme({
      systems: ['design/systems/plain.json'],
      palettes: ['design/palettes/neutral.json'],
      fonts: false,
    }),
  ],
  resolve: { alias, dedupe: ['react', 'react-dom'] },
  build: {
    write: false,
    minify: true,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { input: resolve(ROOT, 'scripts/performance/fixture.tsx') },
  },
})

const files = new Map()
const entries = []
for (const file of (Array.isArray(output) ? output : [output]).flatMap((result) => result.output)) {
  files.set(`/${file.fileName}`, file.type === 'chunk' ? file.code : String(file.source))
  if (file.type === 'chunk' && file.isEntry) entries.push(`/${file.fileName}`)
}
const sheets = [...files].filter(([name]) => name.endsWith('.css')).map(([name]) => name)
const document =
  '<!doctype html><html lang="en"><head><meta charset="UTF-8"><title>Polymorph performance</title>' +
  sheets.map((name) => `<link rel="stylesheet" href="${name}">`).join('') +
  '</head><body><div id="root"></div>' +
  entries.map((name) => `<script type="module" src="${name}"></script>`).join('') +
  '</body></html>'
const types = { '.css': 'text/css', '.js': 'text/javascript' }
const server = createServer((request, response) => {
  const path = new URL(request.url ?? '/', 'http://x').pathname
  const body = files.get(path) ?? document
  response.writeHead(200, {
    'content-type': files.has(path)
      ? (types[extname(path)] ?? 'application/octet-stream')
      : 'text/html',
    'cache-control': files.has(path) ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  response.end(body)
})
await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
const address = server.address()
const origin = `http://127.0.0.1:${address.port}`

const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] })
const cases = ['data-table', 'virtual-list']
const results = Object.fromEntries(cases.map((name) => [name, []]))

async function load(page) {
  await page.waitForFunction(() => globalThis.__pmPerformance?.settled === true)
  return page.evaluate(() => {
    const paint = globalThis.performance.getEntriesByType('paint')
    const first = paint.find((entry) => entry.name === 'first-contentful-paint')
    return { ready: globalThis.__pmPerformance.ready, fcp: first?.startTime ?? null }
  })
}

try {
  for (const name of cases) {
    for (let run = 0; run < runs; run += 1) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await context.newPage()
      const cdp = await context.newCDPSession(page)
      await cdp.send('Network.enable')
      await cdp.send('Network.clearBrowserCache')
      await page.goto(`${origin}/?case=${name}`, { waitUntil: 'networkidle' })
      const cold = await load(page)
      await page.reload({ waitUntil: 'networkidle' })
      const warm = await load(page)
      const update = await page.evaluate(() => globalThis.__pmPerformance.update?.())
      const scroll =
        name === 'virtual-list'
          ? await page.evaluate(() => globalThis.__pmPerformance.scroll?.())
          : undefined
      await cdp.send('HeapProfiler.collectGarbage')
      await cdp.send('Performance.enable')
      const metrics = await cdp.send('Performance.getMetrics')
      const heap = metrics.metrics.find((metric) => metric.name === 'JSHeapUsedSize')?.value
      results[name].push({ cold, warm, update, scroll, heap })
      await context.close()
    }
  }
} finally {
  await browser.close()
  await new Promise((closed) => server.close(closed))
}

const median = (values) => {
  const sorted = values
    .filter((value) => value !== null && value !== undefined)
    .sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}
const ms = (value) => `${value.toFixed(1)} ms`
const mb = (value) => `${(value / 1024 / 1024).toFixed(1)} MB`

for (const name of cases) {
  const values = results[name]
  const coldReady = median(values.map((value) => value.cold.ready))
  const coldFcp = median(values.map((value) => value.cold.fcp))
  const warmReady = median(values.map((value) => value.warm.ready))
  const warmFcp = median(values.map((value) => value.warm.fcp))
  const update = median(values.map((value) => value.update))
  const heap = median(values.map((value) => value.heap))
  const scroll = median(values.map((value) => value.scroll))
  console.log(
    `${name}: cold ready ${ms(coldReady)}, FCP ${ms(coldFcp)}; ` +
      `warm ready ${ms(warmReady)}, FCP ${ms(warmFcp)}; update ${ms(update)}; ` +
      `${scroll === undefined ? '' : `scroll ${ms(scroll)}; `}heap ${mb(heap)}`,
  )
}

const directory = resolve(ROOT, '.local/performance')
mkdirSync(directory, { recursive: true })
const report = {
  generatedAt: new Date().toISOString(),
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(),
  runs,
  cases: results,
}
writeFileSync(resolve(directory, 'latest.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log('performance: raw runs written to .local/performance/latest.json')

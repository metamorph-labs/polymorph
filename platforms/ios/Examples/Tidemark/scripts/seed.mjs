#!/usr/bin/env node
// Writes the app's seed and the test that holds the Swift port to the web's engine.
//
// The web app's workspace (`apps/analytics/src/state/seed.ts`) is written to
// `Sources/TidemarkKit/Resources/seed.json`: its folders, segments, report specs (the fields each
// spec sets over a blank definition, with days before the seed day), pins, annotations (as days
// before the seed day), the overview's choices and the goals. The app builds the same workspace
// from it on the day it first runs.
//
// The web's event stream and a few of its numbers on one fixed day are written to
// `Tests/TidemarkKitTests/web-stream.json`, which `StreamTests` compares the Swift port with.
// Both files are then formatted with the repository's Prettier.
//
// Run from the repository root: `node platforms/ios/Examples/Tidemark/scripts/seed.mjs`.

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { createJiti } from 'jiti'

const APP = resolve(import.meta.dirname, '..')
const ROOT = resolve(APP, '../../../..')
const SRC = resolve(ROOT, 'apps/analytics/src')
const SEED = resolve(SRC, 'state/seed.ts')
const SEED_OUT = resolve(APP, 'Sources/TidemarkKit/Resources/seed.json')
const STREAM_OUT = resolve(APP, 'Tests/TidemarkKitTests/web-stream.json')

const jiti = createJiti(SEED)
// The specs are a module constant the web does not export, so the module is evaluated with one
// more export line, under its own file name so that its imports resolve.
const source = `${readFileSync(SEED, 'utf8')}\nexport { SPECS, WIDE }\n`
const seed = await jiti.evalModule(source, { filename: SEED, async: true })
const time = await jiti.import(resolve(SRC, 'logic/time.ts'))
const events = await jiti.import(resolve(SRC, 'logic/events.ts'))
const query = await jiti.import(resolve(SRC, 'logic/query.ts'))
const reports = await jiti.import(resolve(SRC, 'logic/reports.ts'))

// Noon UTC on 3 December 2026, the moment the web's own tests start at.
const NOW = Date.UTC(2026, 11, 3, 12, 0, 0)
const SEED_DAY = time.dayOfMs(NOW)
const sample = seed.seedState(NOW)

const tables = {
  folders: seed.FOLDERS,
  segments: seed.SEGMENTS,
  specs: seed.SPECS,
  pins: sample.pins,
  annotations: sample.annotations.map((annotation) => ({
    id: annotation.id,
    ago: SEED_DAY - time.dayOfIso(annotation.date),
    label: annotation.label,
    kind: annotation.kind,
  })),
  home: sample.home,
  goals: sample.goals,
  serial: sample.serial,
}
writeFileSync(SEED_OUT, `${JSON.stringify(tables, null, 2)}\n`)

// The digest: each list as one line per record, hashed, with the counts and a few numbers.
const hash = (lines) => createHash('sha256').update(lines.join('\n')).digest('hex')
const data = events.generate(SEED_DAY)
const accountLine = (a) =>
  [
    a.id,
    a.name,
    a.country,
    a.channel,
    a.device,
    a.seats,
    a.signupMinute,
    a.activatedMinute ?? '',
    a.plan,
    a.mrr,
    a.churned,
  ].join('|')
const eventLine = (e) =>
  [e.t, e.a, e.type, e.plan, e.device, e.feature, e.amount, e.fromPlan, e.prev].join('|')

const context = {
  data,
  segments: seed.SEGMENTS,
  workspace: { weekStart: 1, zoneOffset: 0 },
  rate: 1,
  annotations: sample.annotations,
  bucketLabel: (day, grain) => `${grain}:${day}`,
}
const month = { start: data.lastDay - 29, end: data.lastDay }
const quarter = { start: data.lastDay - 89, end: data.lastDay }
const defOf = (id) => sample.reports.find((report) => report.id === id).def
const cells = (result) =>
  result.table.rows.map((row) =>
    result.table.columns.map((column) => {
      const value = row.cells[column.key]
      return typeof value === 'number' ? Number(value.toFixed(6)) : (value ?? null)
    }),
  )

const stream = {
  seedDay: SEED_DAY,
  accounts: { count: data.accounts.length, sha256: hash(data.accounts.map(accountLine)) },
  events: {
    count: data.events.length,
    sha256: hash(data.events.map(eventLine)),
    first: data.events.slice(0, 3).map(eventLine),
  },
  firstAccount: accountLine(data.accounts[0]),
  signups30: query.total(context, 'signups', { range: month, filters: [], segmentId: null }),
  mrr30: query.total(context, 'mrr', { range: month, filters: [], segmentId: null }),
  channelWeeks: query
    .series(context, {
      range: quarter,
      filters: [],
      segmentId: null,
      measure: 'signups',
      grain: 'week',
      dim: 'channel',
    })
    .groups.map((group) => ({ key: group.key, values: group.values, total: group.total })),
  segmentSizes: seed.SEGMENTS.map((segment) => ({
    id: segment.id,
    size: query.accountsMatching(data, segment.match, segment.rules).size,
  })),
  reports: Object.fromEntries(
    [
      'r-funnel',
      'r-retention',
      'r-channels',
      'r-uses',
      'r-treemap',
      'r-profile',
      'r-scatter',
      'r-net-mrr',
    ].map((id) => {
      const result = reports.run(defOf(id), context)
      return [id, { empty: result.empty, cells: cells(result) }]
    }),
  ),
}
writeFileSync(STREAM_OUT, `${JSON.stringify(stream, null, 2)}\n`)

execFileSync('pnpm', ['exec', 'prettier', '--write', SEED_OUT, STREAM_OUT], {
  cwd: ROOT,
  stdio: 'inherit',
})
console.log(
  `seed: ${tables.specs.length} reports, ${tables.segments.length} segments; web stream: ${stream.accounts.count} accounts, ${stream.events.count} events`,
)

#!/usr/bin/env node
// Writes the app's seed from the web app's (`apps/sales/src/state/seed.ts`).
//
// The web seeds its data from the moment it first runs, with a fixed stream of numbers. This
// script runs that seed at one fixed moment and writes every record to
// `core/src/main/resources/plumbline/seed.json.txt`, with each day written as its distance from
// that moment's day: `0` is the day the app first runs, `-3` three days before it. The app adds
// the day it is seeded to each, so the deals stand at the same distance from today as the web's.
//
// Run from the repository root: `node platforms/android/examples/plumbline/tools/seed.mjs`.

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { createJiti } from 'jiti'

const APP = resolve(import.meta.dirname, '..')
const ROOT = resolve(APP, '../../../..')
const SRC = resolve(ROOT, 'apps/sales/src')

const jiti = createJiti(resolve(SRC, 'state/seed.ts'))
const seed = await jiti.import(resolve(SRC, 'state/seed.ts'))
const days = await jiti.import(resolve(SRC, 'logic/days.ts'))

// Noon UTC on 4 December 2026. Any moment gives the same records at the same distances, except
// the quotas, which follow the quarters around the moment.
const NOW = Date.UTC(2026, 11, 4, 12, 0, 0)
const TODAY = days.dayOfMs(NOW)
const state = seed.seedState(NOW)
const at = (day) => (day === null ? null : day - TODAY)

const tables = {
  people: state.people,
  accounts: state.accounts.map((account) => ({ ...account, since: at(account.since) })),
  contacts: state.contacts,
  deals: state.deals.map((deal) => ({
    ...deal,
    created: at(deal.created),
    close: at(deal.close),
    nextStepDay: at(deal.nextStepDay),
    history: deal.history.map((entry) => ({ stage: entry.stage, day: at(entry.day) })),
  })),
  activities: state.activities.map((activity) => ({ ...activity, day: at(activity.day) })),
}

// One record a line, so a change to the seed reads as a change to the records it touches.
const lines = (rows) => rows.map((row) => `    ${JSON.stringify(row)}`).join(',\n')
const text = [
  '{',
  Object.entries(tables)
    .map(([name, rows]) => `  "${name}": [\n${lines(rows)}\n  ]`)
    .join(',\n'),
  '}',
  '',
].join('\n')
writeFileSync(resolve(APP, 'core/src/main/resources/plumbline/seed.json.txt'), text)
console.log(
  `${tables.people.length} people, ${tables.accounts.length} accounts, ${tables.contacts.length} contacts, ${tables.deals.length} deals, ${tables.activities.length} activities`,
)

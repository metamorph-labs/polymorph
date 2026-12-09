#!/usr/bin/env node
// Writes `Sources/LindenDeskKit/Resources/data.json`, the lists the web app's seed builds its world
// from, and `Tests/LindenDeskKitTests/parity.json`, the web app's world built on
// a fixed day, which the Swift port of the seed is held to.
//
// The lists are module constants of `apps/scheduler/src/data/seed.ts`, which
// exports only its builder. The script reads the module's text, adds an export
// of the lists, and loads that copy with jiti from a file beside this script,
// which it removes again. Run it from the repository root after the web seed
// changes: `node platforms/ios/Examples/LindenDesk/scripts/seed.mjs`.

import { createRequire } from 'node:module'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'

const ROOT = resolve(import.meta.dirname, '../../../../..')
const HERE = resolve(import.meta.dirname, '..')
const WEB = join(ROOT, 'apps/scheduler/src')
const require = createRequire(join(ROOT, 'package.json'))
const { createJiti } = require('jiti')

const LISTS = [
  'CLINICS',
  'SERVICES',
  'STAFF',
  'WEEKS',
  'LEAVE',
  'FIRST_NAMES',
  'LAST_NAMES',
  'STREETS',
  'CONDITIONS',
  'MEDICATIONS',
  'ALLERGIES',
  'RELATIONS',
  'NOTES',
  'VISIT_NOTES',
]

const source = readFileSync(join(WEB, 'data/seed.ts'), 'utf8')
  .replaceAll("'../logic/time'", JSON.stringify(join(WEB, 'logic/time.ts')))
  .replaceAll("'./types'", JSON.stringify(join(WEB, 'data/types.ts')))
  .replace('export const CONDITIONS', 'const CONDITIONS')
const copy = join(HERE, 'scripts/.seed-copy.ts')
writeFileSync(copy, `${source}\nexport { ${LISTS.join(', ')} }\n`)

try {
  const jiti = createJiti(import.meta.url)
  const seed = await jiti.import(copy)

  // The waiting list's wants are written inside the builder, so they are read
  // back from a build: each entry's patient index and how many days ago it was added.
  const today = '2026-12-09'
  const world = seed.buildData(today, 10 * 60 + 15)
  const daysAgo = (day) => Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000)
  const wants = world.waitlist.map((entry) => ({
    patient: Number(entry.patientId.slice(2)) - 1,
    clinicId: entry.clinicId,
    serviceId: entry.serviceId,
    staffId: entry.staffId,
    parts: entry.parts,
    note: entry.note,
    daysAgo: daysAgo(entry.added),
  }))

  const weeks = Object.fromEntries(
    Object.entries(seed.WEEKS).map(([staffId, pattern]) => [
      staffId,
      Object.entries(pattern).map(([weekday, [clinicId, start, end]]) => ({
        weekday: Number(weekday),
        clinicId,
        start,
        end,
      })),
    ]),
  )
  const data = {
    clinics: seed.CLINICS,
    services: seed.SERVICES,
    staff: seed.STAFF,
    weeks,
    leave: seed.LEAVE.map(([staffId, from, days]) => ({ staffId, from, days })),
    firstNames: seed.FIRST_NAMES,
    lastNames: seed.LAST_NAMES,
    streets: seed.STREETS,
    conditions: seed.CONDITIONS,
    medications: seed.MEDICATIONS,
    allergies: seed.ALLERGIES,
    relations: seed.RELATIONS,
    notes: seed.NOTES,
    visitNotes: seed.VISIT_NOTES,
    waitlist: wants,
  }
  writeFileSync(
    join(HERE, 'Sources/LindenDeskKit/Resources/data.json'),
    `${JSON.stringify(data, null, 2)}\n`,
  )

  // A few records of the fixed day's world, and its counts, for the port's test.
  const parity = {
    today,
    minute: world.minute,
    counts: {
      patients: world.patients.length,
      shifts: world.shifts.length,
      appointments: world.appointments.length,
      cancelled: world.appointments.filter((entry) => entry.status === 'cancelled').length,
      noShows: world.appointments.filter((entry) => entry.status === 'no-show').length,
    },
    patients: [0, 11, 57, 319].map((index) => world.patients[index]),
    appointments: [0, 1, 500, 3000, world.appointments.length - 1].map(
      (index) => world.appointments[index],
    ),
    todays: world.appointments
      .filter((entry) => entry.day === today)
      .map((entry) => `${entry.id} ${entry.staffId} ${entry.start} ${entry.status}`),
  }
  writeFileSync(
    join(HERE, 'Tests/LindenDeskKitTests/parity.json'),
    `${JSON.stringify(parity, null, 2)}\n`,
  )
  process.stdout.write(
    `data.json and parity.json written, ${world.appointments.length} visits on the fixed day\n`,
  )
} finally {
  rmSync(copy, { force: true })
}

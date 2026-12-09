#!/usr/bin/env node
// Writes the app's seed and the test that holds the Kotlin port to the web's seed.
//
// The web app builds its world (`apps/scheduler/src/data/seed.ts`) against the day and the minute
// it first runs, from fixed tables and one seeded generator. The tables are written here to
// `core/src/main/resources/lindendesk/seed.json.txt`, which the app bundles and builds the same
// world from. A digest of the web's world on two fixed days is written to
// `core/src/test/resources/lindendesk/web-world.json.txt`, which `SeedTest` compares the Kotlin
// build with.
//
// Run from the repository root: `node platforms/android/examples/lindendesk/tools/seed.mjs`.

import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { createJiti } from 'jiti'

const APP = resolve(import.meta.dirname, '..')
const ROOT = resolve(APP, '../../../..')
const SEED = resolve(ROOT, 'apps/scheduler/src/data/seed.ts')

// The tables are module constants the web does not export, so the module is evaluated with one
// more export line, under its own file name so that its imports resolve.
const TABLES = [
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
  'ROOM_HINT',
]
const jiti = createJiti(SEED)
const source = `${readFileSync(SEED, 'utf8')}\nexport { ${TABLES.filter((name) => name !== 'CONDITIONS').join(', ')} }\n`
const seed = await jiti.evalModule(source, { filename: SEED, async: true })

// The waiting list's wants are local to the web's builder, so they are read back from a build:
// the entry's id carries the patient's index, and `added` the days before today.
const BASE_DAY = '2026-12-09'
const sample = seed.buildData(BASE_DAY, 640)
const daysBefore = (day) => Math.round((Date.parse(BASE_DAY) - Date.parse(day)) / 86_400_000)
const waitlist = sample.waitlist.map((entry) => ({
  patient: Number(entry.id.slice(2)),
  clinicId: entry.clinicId,
  serviceId: entry.serviceId,
  staffId: entry.staffId,
  parts: entry.parts,
  note: entry.note,
  daysAgo: daysBefore(entry.added),
}))

const tables = {
  clinics: seed.CLINICS,
  services: seed.SERVICES,
  staff: seed.STAFF,
  weeks: Object.fromEntries(
    Object.entries(seed.WEEKS).map(([id, pattern]) => [
      id,
      Object.fromEntries(
        Object.entries(pattern).map(([weekday, [clinicId, start, end]]) => [
          weekday,
          { clinicId, start, end },
        ]),
      ),
    ]),
  ),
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
  roomHints: Object.fromEntries(
    Object.entries(seed.ROOM_HINT).map(([group, pattern]) => [group, pattern.source]),
  ),
  waitlist,
}
writeFileSync(
  resolve(APP, 'core/src/main/resources/lindendesk/seed.json.txt'),
  `${JSON.stringify(tables, null, 2)}\n`,
)

// The digest: each list as one line per record, hashed, with the counts and the first records.
const hash = (lines) => createHash('sha256').update(lines.join('\n')).digest('hex')
const patientLine = (p) =>
  [
    p.id,
    p.first,
    p.last,
    p.preferred,
    p.dob,
    p.sex,
    p.phone,
    p.email,
    p.address,
    p.postcode,
    p.emergencyName,
    p.emergencyRelation,
    p.emergencyPhone,
    p.conditions.join(','),
    p.allergies,
    p.medications.join(','),
    p.smoking,
    p.consents.join(','),
    p.clinicId,
    p.registered,
    p.notes.map((n) => `${n.id}@${n.at}@${n.authorId}@${n.text}`).join(';'),
    p.flaky === true ? 'flaky' : '',
  ].join('|')
const visitLine = (a) =>
  [
    a.id,
    a.patientId,
    a.staffId,
    a.clinicId,
    a.roomId,
    a.serviceId,
    a.day,
    a.start,
    a.minutes,
    a.status,
    a.cancelReason ?? '',
    a.note,
    a.reminder,
    a.history.map((e) => `${e.kind}@${e.at}@${e.actorId}`).join(';'),
  ].join('|')
const shiftLine = (s) =>
  [s.id, s.staffId, s.clinicId, s.day, s.start, s.end, s.kind, s.state].join('|')

const digest = (day, minute) => {
  const world = seed.buildData(day, minute)
  return {
    day,
    minute,
    patients: { count: world.patients.length, sha256: hash(world.patients.map(patientLine)) },
    appointments: {
      count: world.appointments.length,
      sha256: hash(world.appointments.map(visitLine)),
      first: world.appointments.slice(0, 3).map(visitLine),
    },
    shifts: { count: world.shifts.length, sha256: hash(world.shifts.map(shiftLine)) },
    firstPatient: patientLine(world.patients[0]),
  }
}

// A Wednesday morning, and the Sunday the clocks go forward.
const worlds = [digest(BASE_DAY, 640), digest('2027-03-28', 905)]
writeFileSync(
  resolve(APP, 'core/src/test/resources/lindendesk/web-world.json.txt'),
  `${JSON.stringify(worlds, null, 2)}\n`,
)
console.log(
  `seed: ${tables.clinics.length} clinics, ${tables.staff.length} staff; web worlds: ${worlds
    .map((world) => `${world.day} ${world.appointments.count} visits`)
    .join(', ')}`,
)

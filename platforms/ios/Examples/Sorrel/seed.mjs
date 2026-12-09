// Writes `Resources/data.json`, Sorrel's seed, from the web app's seed
// (`apps/mail/src/data/seed.ts`), so the two apps hold the same people, mail
// and words. Run it from the repository root after the web seed changes:
//
//   node platforms/ios/Examples/Sorrel/seed.mjs
//
// The web seed is resolved against one fixed instant. Every instant in it is
// written as whole minutes from that instant (`at: -1440` is a day before),
// and the out-of-office days as whole days from its day, so the app resolves
// them against the moment it first opens and the mail is always fresh. The
// out-of-office words name their days with `{away}` and `{back}`, which the
// app fills in from the days it resolved. A seeded message after the first of
// its conversation quotes the one before it, so the file leaves the quote out
// and the app quotes it again as it reads the file.

import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createJiti } from 'jiti'

const here = dirname(fileURLToPath(import.meta.url))
const web = join(here, '../../../../apps/mail/src/data')
const jiti = createJiti(import.meta.url)
const { buildSeed } = await jiti.import(join(web, 'seed.ts'))
const { longDay, plusDays } = await jiti.import(join(web, 'threads.ts'))

const NOW = '2026-12-09T10:00:00.000Z'
const now = Date.parse(NOW)
const today = Date.parse(NOW.slice(0, 10))
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const minutes = (instant) => Math.round((Date.parse(instant) - now) / MINUTE)
const days = (date) => Math.round((Date.parse(date) - today) / DAY)

/** Every key whose value is an instant, written as minutes from the fixed one. */
const INSTANTS = new Set(['at', 'sendAt', 'snoozedUntil', 'savedAt'])

function offsets(value, key) {
  if (Array.isArray(value)) return value.map((item) => offsets(item))
  if (value === null || typeof value !== 'object') {
    return typeof value === 'string' && INSTANTS.has(key) ? minutes(value) : value
  }
  // A rich-text document is kept as the web writes it.
  if (value.format === 'polymorph-rich-text/1') return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([name]) => name !== 'quoted')
      .map(([name, item]) => [name, offsets(item, name)]),
  )
}

function persona(id) {
  const seed = buildSeed(NOW, id)
  const away = seed.preferences.outOfOffice
  const start = new Date(Date.parse(away.start))
  const end = new Date(Date.parse(away.end))
  const awayWords = `${longDay(start)} to ${longDay(end)}`
  const back = longDay(plusDays(start, 7))
  const preferences = {
    ...seed.preferences,
    outOfOffice: {
      on: away.on,
      start: days(away.start),
      end: days(away.end),
      subject: away.subject.replace(back, '{back}'),
      message: away.message.replaceAll(awayWords, '{away}').replaceAll(back, '{back}'),
    },
  }
  return offsets({
    labels: seed.labels,
    contacts: seed.contacts,
    conversations: seed.conversations,
    drafts: seed.drafts,
    filters: seed.filters,
    preferences,
    arrivals: seed.arrivals,
    replies: seed.replies,
  })
}

const maya = buildSeed(NOW, 'maya')
const data = {
  product: maya.product,
  personas: maya.personas,
  seeds: { maya: persona('maya'), theo: persona('theo') },
}

writeFileSync(join(here, 'Resources/data.json'), `${JSON.stringify(data, null, 2)}\n`)

// Writes `Resources/data.json`, Nightjar's seed, from the web app's seed
// (`apps/ops/src/data/`), so the two apps hold the same people, services,
// releases, deploys, incidents, rules, tokens and audit trail. Run it from the
// repository root after the web seed changes:
//
//   node platforms/ios/Examples/Nightjar/seed.mjs
//
// The web seed is written against one fixed moment, in UTC. Every moment in
// it is written as milliseconds from that moment (`startedAt: -1560000` is
// twenty-six minutes before), so the app resolves them against the moment it
// first opens and the fleet is always as fresh as it was seeded.

process.env.TZ = 'UTC'

const { writeFileSync } = await import('node:fs')
const { dirname, join } = await import('node:path')
const { fileURLToPath } = await import('node:url')
const { createJiti } = await import('jiti')

const here = dirname(fileURLToPath(import.meta.url))
const web = join(here, '../../../../apps/ops/src')
const jiti = createJiti(import.meta.url)
const catalog = await jiti.import(join(web, 'data/catalog.ts'))
const { seedState, releasesOf } = await jiti.import(join(web, 'state/state.ts'))

const NOW = Date.parse('2026-12-09T14:00:00.000Z')

/** Every key whose value is a moment, written as milliseconds from the fixed one. */
const MOMENTS = new Set([
  'at',
  'builtAt',
  'startedAt',
  'pausedAt',
  'cancelledAt',
  'resolvedAt',
  'createdAt',
  'lastUsedAt',
  'expiresAt',
  'mutedUntil',
])

function offsets(value, key) {
  if (Array.isArray(value)) return value.map((item) => offsets(item))
  if (value === null || typeof value !== 'object') {
    return typeof value === 'number' && MOMENTS.has(key) ? value - NOW : value
  }
  // An audit entry's stored record keeps its keys' order as a list, which a decoder keeps.
  if (key === 'detail')
    return Object.entries(value).map(([name, item]) => ({ key: name, value: item }))
  return Object.fromEntries(
    Object.entries(value).map(([name, item]) => [name, offsets(item, name)]),
  )
}

const state = seedState(NOW)
const file = {
  product: catalog.PRODUCT,
  people: catalog.PEOPLE,
  services: catalog.SERVICES,
  zones: catalog.ZONES,
  channels: catalog.CHANNELS,
  scopes: catalog.SCOPES,
  releases: offsets(releasesOf(state)),
  deploys: offsets(state.deploys),
  incidents: offsets(state.incidents),
  rules: offsets(state.rules),
  tokens: offsets(state.tokens),
  audit: offsets(state.audit),
}

writeFileSync(join(here, 'Resources/data.json'), `${JSON.stringify(file, null, 2)}\n`)
console.log(
  `wrote ${file.releases.length} releases, ${file.deploys.length} deploys, ${file.incidents.length} incidents, ${file.audit.length} audit entries`,
)

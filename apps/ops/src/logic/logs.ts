import { SERVICES } from '../data/catalog'
import type { Deploy, EnvId, Service } from '../data/types'
import { readDeploy, type Effect, type StepKind } from './deploys'
import { between, pick, token, unit } from './random'

/**
 * The log lines. Each second, each service writes zero, one or two lines, decided by a draw keyed
 * on the service, the environment and the second. A stretch of the log is therefore the same
 * whenever it is read, and the tail is the stretch that ends now.
 */

export type LogLevel = 'info' | 'warning' | 'error'

export interface LogEntry {
  id: string
  at: number
  serviceId: string
  level: LogLevel | null
  text: string
}

const ENV_RATE: Record<EnvId, number> = { production: 1, staging: 0.5, development: 0.3 }

type Template = (key: string) => string

const ref = (key: string) => `PW-${token(`${key}:ref`, 7).toUpperCase()}`
const shipper = (key: string) => `shp_${between(`${key}:shipper`, 1001, 9870)}`
const request = (key: string) => `req_${token(`${key}:req`, 10)}`
const ms = (key: string, min: number, max: number) => `${between(`${key}:ms`, min, max)}ms`
const HOSTS = [
  'hooks.northwind-outdoor.example',
  'api.fernleaf.example',
  'erp.castellan.example',
  'ship.quillandco.example',
]

const ORDINARY: Record<string, readonly Template[]> = {
  gateway: [
    (key) => `GET /v2/parcels/${ref(key)} 200 ${ms(key, 9, 38)} ${shipper(key)} ${request(key)}`,
    (key) => `POST /v1/quotes 200 ${ms(key, 60, 190)} ${shipper(key)} ${request(key)}`,
    (key) => `POST /v2/labels 201 ${ms(key, 180, 420)} ${shipper(key)} ${request(key)}`,
    (key) => `token verified kid=k${between(`${key}:kid`, 11, 14)} ${shipper(key)}`,
    (key) => `route table reloaded routes=${between(`${key}:routes`, 212, 218)}`,
  ],
  auth: [
    (key) => `session issued ${shipper(key)} method=password ttl=3600s`,
    (key) => `session issued ${shipper(key)} method=sso idp=okapi ttl=3600s`,
    (key) => `refresh accepted ${shipper(key)} ${request(key)}`,
    (key) => `jwks served kid=k${between(`${key}:kid`, 11, 14)} cache=hit`,
  ],
  tracking: [
    (key) => `parcel ${ref(key)} status=out_for_delivery events=${between(`${key}:ev`, 4, 19)}`,
    (key) => `parcel ${ref(key)} status=delivered signed_by=resident`,
    (key) => `timeline served ${ref(key)} ${ms(key, 22, 80)} cache=miss`,
    (key) => `timeline served ${ref(key)} ${ms(key, 3, 9)} cache=hit`,
  ],
  labels: [
    (key) => `rendered label ${ref(key)} format=pdf pages=1 ${ms(key, 140, 320)}`,
    (key) => `rendered label ${ref(key)} format=zpl ${ms(key, 40, 95)}`,
    (key) => `rendered customs form CN23 ${ref(key)} ${ms(key, 260, 520)}`,
    (key) => `font cache warm glyphs=${between(`${key}:glyphs`, 2210, 2260)}`,
  ],
  rates: [
    (key) =>
      `quote ${request(key)} carriers=${between(`${key}:c`, 3, 7)} cheapest=${pick(`${key}:carrier`, ['brightpost', 'nordhaul', 'tidal', 'kestrel'])} ${ms(key, 55, 160)}`,
    (key) =>
      `rate card loaded carrier=${pick(`${key}:carrier`, ['brightpost', 'nordhaul', 'tidal', 'kestrel'])} zones=${between(`${key}:zones`, 38, 61)}`,
    (key) => `quote ${request(key)} served from cache ${ms(key, 4, 12)}`,
  ],
  notifications: [
    (key) => `sent email template=out_for_delivery ${ref(key)} provider=postmill`,
    (key) => `sent sms template=delivered ${ref(key)} segments=1`,
    (key) => `push accepted ${ref(key)} devices=${between(`${key}:dev`, 1, 3)}`,
    (key) => `batch flushed size=${between(`${key}:batch`, 40, 250)} ${ms(key, 30, 110)}`,
  ],
  webhooks: [
    (key) =>
      `delivered event=parcel.scanned to ${pick(`${key}:host`, HOSTS)} 200 ${ms(key, 60, 240)} attempt=1`,
    (key) =>
      `delivered event=parcel.delivered to ${pick(`${key}:host`, HOSTS)} 204 ${ms(key, 60, 240)} attempt=1`,
    (key) =>
      `queue depth=${between(`${key}:depth`, 0, 140)} oldest=${between(`${key}:old`, 0, 2)}s`,
  ],
  billing: [
    (key) =>
      `metered shipment ${ref(key)} ${shipper(key)} band=${pick(`${key}:band`, ['S', 'M', 'L'])}`,
    (key) => `usage snapshot written ${shipper(key)} items=${between(`${key}:items`, 12, 4800)}`,
  ],
  search: [
    (key) =>
      `query terms=${between(`${key}:terms`, 1, 4)} hits=${between(`${key}:hits`, 0, 60)} ${ms(key, 8, 44)} ${shipper(key)}`,
    (key) => `segment merged docs=${between(`${key}:docs`, 12_000, 90_000)} ${ms(key, 300, 900)}`,
  ],
  geocoder: [
    (key) =>
      `geocoded postcode=${pick(`${key}:pc`, ['EH6', 'M4', 'BS1', 'LS11', 'CF10', 'G41'])} zone=${between(`${key}:zone`, 101, 148)} ${ms(key, 6, 30)}`,
    (key) => `address normalised confidence=0.${between(`${key}:conf`, 82, 99)} ${request(key)}`,
  ],
  ingest: [
    (key) =>
      `batch committed scans=${between(`${key}:scans`, 180, 640)} depot=${pick(`${key}:depot`, ['LEI-2', 'GLA-1', 'BRS-4', 'MAN-3'])} lag=${between(`${key}:lag`, 0, 3)}s`,
    (key) =>
      `partition ${between(`${key}:part`, 0, 23)} offset advanced by ${between(`${key}:off`, 200, 900)}`,
    (key) =>
      `handheld sync courier=c_${between(`${key}:courier`, 300, 999)} scans=${between(`${key}:hs`, 3, 40)}`,
  ],
  scheduler: [
    (key) =>
      `job manifest-export tick shippers=${between(`${key}:sh`, 20, 90)} ${ms(key, 400, 1800)}`,
    (key) => `job heartbeat ok workers=2 queued=${between(`${key}:q`, 0, 6)}`,
  ],
}

const WARNINGS: readonly Template[] = [
  (key) =>
    `slow query ${ms(key, 480, 1900)} table=${pick(`${key}:table`, ['events', 'parcels', 'shippers', 'invoices'])} ${request(key)}`,
  (key) => `retrying upstream call attempt=2 reason=connection_reset ${request(key)}`,
  (key) => `rate limit near ${shipper(key)} used=${between(`${key}:used`, 82, 97)}%`,
  (key) => `connection pool wait ${ms(key, 120, 700)} in_use=${between(`${key}:use`, 18, 20)}/20`,
]

const ERRORS: readonly Template[] = [
  (key) =>
    `upstream 502 from ${pick(`${key}:up`, ['carrier-api', 'postmill', 'geo-tiles'])} after ${ms(key, 900, 5000)} ${request(key)}`,
  (key) => `unhandled rejection: socket hang up ${request(key)}`,
  (key) => `request failed 500 ${ms(key, 8, 60)} ${shipper(key)} ${request(key)}`,
]

/** What a service writes while an effect is making it worse. `rates` has its own fault's words. */
const FAULT: Record<string, readonly [LogLevel, Template][]> = {
  rates: [
    [
      'error',
      (key) =>
        `quote failed: currency table missing ${pick(`${key}:cur`, ['SEK', 'NOK', 'DKK', 'PLN', 'CHF'])} ${shipper(key)} ${request(key)}`,
    ],
    ['error', (key) => `POST /v1/quotes 500 ${ms(key, 6, 22)} ${shipper(key)} ${request(key)}`],
    [
      'warning',
      () => 'pricing-cache: currency-table has 4 of 31 currencies, no fallback configured',
    ],
  ],
  webhooks: [
    [
      'error',
      (key) =>
        `delivery to ${pick(`${key}:host`, HOSTS)} timed out after 30000ms attempt=${between(`${key}:attempt`, 1, 5)}`,
    ],
    [
      'warning',
      (key) =>
        `queue depth=${between(`${key}:depth`, 40_000, 180_000)} oldest=${between(`${key}:old`, 120, 720)}s`,
    ],
  ],
}

const GENERIC_FAULT: readonly [LogLevel, Template][] = [
  ['error', (key) => `request failed 503 ${ms(key, 2000, 9000)} ${request(key)}`],
  ['warning', (key) => `health check slow ${ms(key, 900, 2400)}`],
]

function faulty(effects: readonly Effect[], serviceId: string, env: EnvId, at: number): boolean {
  return effects.some(
    (effect) =>
      effect.serviceId === serviceId && effect.env === env && at >= effect.from && at < effect.to,
  )
}

function linesAt(
  service: Service,
  env: EnvId,
  second: number,
  effects: readonly Effect[],
): LogEntry[] {
  const key = `${service.id}:${env}:${second}`
  const at = second * 1000
  const chance = (0.04 + (service.rps / 1840) * 0.36) * ENV_RATE[env]
  const draw = unit(key)
  const entries: LogEntry[] = []
  const add = (level: LogLevel | null, text: string) => {
    entries.push({
      id: `${key}:${entries.length}`,
      at: at + between(`${key}:${entries.length}:offset`, 0, 999),
      serviceId: service.id,
      level,
      text,
    })
  }

  if (draw < chance) {
    const kind = unit(`${key}:kind`)
    if (kind < 0.012 + service.errorRate * 4) add('error', pick(`${key}:e`, ERRORS)(key))
    else if (kind < 0.07) add('warning', pick(`${key}:w`, WARNINGS)(key))
    else {
      const templates = ORDINARY[service.id] ?? []
      const text = pick(`${key}:o`, templates)(key)
      // A line a handler writes about a request carries no level. A line about the process is info.
      add(
        /^(GET|POST|quote|parcel|delivered|query|geocoded|rendered|sent|metered)/.test(text)
          ? null
          : 'info',
        text,
      )
    }
    if (draw < chance * 0.2) {
      const templates = ORDINARY[service.id] ?? []
      add(null, pick(`${key}:o2`, templates)(`${key}:2`))
    }
  }
  if (faulty(effects, service.id, env, at) && unit(`${key}:fault`) < 0.5) {
    const [level, template] = pick(`${key}:f`, FAULT[service.id] ?? GENERIC_FAULT)
    add(level, template(`${key}:f`))
  }
  return entries
}

/** Every line written in an environment from `from` up to `to`, oldest first. */
export function logsBetween(
  env: EnvId,
  from: number,
  to: number,
  effects: readonly Effect[],
): LogEntry[] {
  const entries: LogEntry[] = []
  for (let second = Math.ceil(from / 1000); second * 1000 < to; second += 1) {
    for (const service of SERVICES) entries.push(...linesAt(service, env, second, effects))
  }
  return entries.sort((one, other) => one.at - other.at)
}

export interface LogFilter {
  /** A service's id, or null for every service. */
  serviceId: string | null
  level: LogLevel | 'all'
  query: string
}

export function filterLogs(entries: readonly LogEntry[], filter: LogFilter): LogEntry[] {
  const query = filter.query.trim().toLowerCase()
  return entries.filter(
    (entry) =>
      (filter.serviceId === null || entry.serviceId === filter.serviceId) &&
      (filter.level === 'all' || entry.level === filter.level) &&
      (query === '' || entry.text.toLowerCase().includes(query)),
  )
}

/** How many of the lines each service wrote, and how many of those are errors. */
export function countByService(
  entries: readonly LogEntry[],
): Map<string, { lines: number; errors: number }> {
  const counts = new Map<string, { lines: number; errors: number }>()
  for (const entry of entries) {
    const count = counts.get(entry.serviceId) ?? { lines: 0, errors: 0 }
    count.lines += 1
    if (entry.level === 'error') count.errors += 1
    counts.set(entry.serviceId, count)
  }
  return counts
}

export interface OutputLine {
  id: string
  /** Milliseconds after the deploy started, without its pauses. */
  offsetMs: number
  level: LogLevel | null
  text: string
}

type StepScript = readonly [share: number, level: LogLevel | null, text: string][]

/** What each kind of step writes, each line at a share of the way through the step. */
function scriptOf(kind: StepKind, deploy: Deploy, name: string, traffic: number): StepScript {
  const image = `registry.parcelwise.example/${name}:${deploy.version}`
  switch (kind) {
    case 'build':
      return [
        [0, 'info', `Resolving ${image}`],
        [
          0.3,
          null,
          `digest sha256:${token(`${deploy.id}:digest`, 12)} verified, signed by release-robot`,
        ],
        [0.6, null, `Pulling on ${deploy.env} nodes`],
        [0.95, 'info', 'Image is on every node'],
      ]
    case 'migrate':
      return [
        [0, 'info', 'Checking for schema migrations'],
        [0.5, null, 'No pending migrations'],
      ]
    case 'canary':
      return [
        [0, 'info', `Starting one canary instance of ${deploy.version}`],
        [0.4, null, 'Canary passed its readiness check'],
        [0.8, 'info', 'Sending 5% of traffic to the canary'],
      ]
    case 'bake':
      return [
        [
          0,
          'info',
          `Baking for ${deploy.bakeSeconds}s: comparing the canary with ${deploy.previousVersion ?? 'the fleet'}`,
        ],
        [0.25, null, 'error rate within 0.2 points of baseline'],
        [0.5, null, 'p95 latency within 8% of baseline'],
        [0.75, null, 'no new error signatures in the canary’s logs'],
        [0.98, 'info', 'Canary analysis passed'],
      ]
    case 'shift':
      return [
        [0, 'warning', `Rolling back to ${deploy.version}`],
        [0.3, null, `Instances of ${deploy.version} are still warm: reusing them`],
        [0.8, 'info', `Half of traffic is back on ${deploy.version}`],
      ]
    case 'rollout':
      return [
        [0, 'info', `Rolling out to ${traffic}% of instances`],
        [0.45, null, 'new instances ready, draining the old ones for 20s'],
        [0.9, 'info', `${traffic}% of traffic is on ${deploy.version}`],
      ]
    case 'verify':
      return [
        [0, 'info', 'Verifying health across all zones'],
        [0.4, null, 'eu-west-1a ok · eu-west-1b ok · eu-west-1c ok'],
        [0.9, 'info', `${name} ${deploy.version} is live in ${deploy.env}`],
      ]
  }
}

/** The output a deploy has written by `now`. A failed deploy ends with why. */
export function deployOutput(deploy: Deploy, name: string, now: number): OutputLine[] {
  const reading = readDeploy(deploy, now)
  const lines: OutputLine[] = []
  let startMs = 0
  reading.steps.forEach((step, index) => {
    const length = step.seconds * 1000
    for (const [share, level, text] of scriptOf(step.kind, deploy, name, step.traffic)) {
      const offsetMs = Math.round(startMs + share * length)
      if (
        offsetMs <= reading.elapsedMs &&
        !(reading.status === 'failed' && index > reading.stepIndex)
      ) {
        lines.push({ id: `${deploy.id}:${index}:${lines.length}`, offsetMs, level, text })
      }
    }
    startMs += length
  })
  if (reading.status === 'failed') {
    lines.push({
      id: `${deploy.id}:failed`,
      offsetMs: reading.elapsedMs,
      level: 'error',
      text: 'Readiness check failed on 2 of 3 new instances: /healthz answered 503 for 30s. Old instances kept all traffic.',
    })
  }
  if (deploy.cancelledAt !== null) {
    lines.push({
      id: `${deploy.id}:cancelled`,
      offsetMs: reading.elapsedMs,
      level: 'warning',
      text: 'Stopped by a rollback before it finished.',
    })
  }
  return lines
}

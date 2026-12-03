import { SERVICES, ZONES } from '../data/catalog'
import type { EnvId, Incident, Service, WindowId } from '../data/types'
import type { Effect } from './deploys'
import { drift, stream, token, unit } from './random'

/**
 * The metrics. Nothing is stored: a service's traffic, errors and latency at a moment are a
 * function of the service, the environment, the moment and the effects in force, so a chart of
 * any window is computed when it is drawn and two pages always agree.
 */

export interface Sample {
  /** Requests a second. */
  rps: number
  /** The share of requests that fail, 0 to 1. */
  errorRate: number
  p50: number
  p95: number
  p99: number
  /** Percent of the instances' CPU in use. */
  cpu: number
  /** Percent of the instances' memory in use. */
  memory: number
}

const ENV_SCALE: Record<EnvId, number> = { production: 1, staging: 0.06, development: 0.015 }

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** How busy the day is at a moment, about 0.25 at night and 1 in mid-afternoon UTC. */
export function busyness(t: number): number {
  const hour = (t / 3_600_000) % 24
  return 0.62 + 0.38 * Math.cos(((hour - 14) / 24) * 2 * Math.PI)
}

/** What the effects in force at `t` add up to for one service in one environment. */
function effectAt(effects: readonly Effect[], serviceId: string, env: EnvId, t: number) {
  let errors = 0
  let latency = 1
  for (const effect of effects) {
    if (effect.serviceId !== serviceId || effect.env !== env) continue
    if (t < effect.from || t >= effect.to) continue
    errors += effect.errors
    latency *= effect.latency
  }
  return { errors, latency }
}

export function sampleAt(
  service: Service,
  env: EnvId,
  t: number,
  effects: readonly Effect[],
): Sample {
  const key = `${service.id}:${env}`
  const busy = busyness(t)
  const effect = effectAt(effects, service.id, env, t)
  const rps =
    service.rps *
    ENV_SCALE[env] *
    busy *
    (1 + 0.08 * drift(`${key}:rps`, t, 90_000) + 0.04 * drift(`${key}:rps:fast`, t, 12_000))
  const errorRate = clamp(
    service.errorRate *
      (1 + 0.5 * drift(`${key}:err`, t, 300_000) + 0.3 * drift(`${key}:err:fast`, t, 20_000)) +
      effect.errors * (1 + 0.22 * drift(`${key}:fault`, t, 40_000)),
    0,
    1,
  )
  const p50 =
    service.latency *
    (0.9 + 0.2 * busy) *
    (1 + 0.06 * drift(`${key}:lat`, t, 120_000) + 0.03 * drift(`${key}:lat:fast`, t, 10_000)) *
    effect.latency
  return {
    rps,
    errorRate,
    p50,
    p95: p50 * (2.4 + 0.3 * drift(`${key}:p95`, t, 60_000)),
    p99: p50 * (4.2 + 0.8 * drift(`${key}:p99`, t, 45_000)),
    cpu: clamp(
      20 + 36 * busy * (1 + 0.1 * drift(`${key}:cpu`, t, 75_000)) + (effect.latency - 1) * 24,
      2,
      99,
    ),
    memory: clamp(46 + 16 * unit(`${key}:mem`) + 5 * drift(`${key}:mem`, t, 1_800_000), 5, 98),
  }
}

export type Health = 'healthy' | 'degraded' | 'down'

/** What a sample says about a service: failing, worse than it should be, or fine. */
export function healthOf(service: Service, sample: Sample): Health {
  if (sample.errorRate >= 0.1) return 'down'
  if (sample.errorRate >= 0.02 || sample.p95 > service.latency * 2.7 * 1.5) return 'degraded'
  return 'healthy'
}

export interface Window {
  id: WindowId
  ms: number
  stepMs: number
}

export const WINDOWS: readonly Window[] = [
  { id: '15m', ms: 15 * 60_000, stepMs: 15_000 },
  { id: '1h', ms: 60 * 60_000, stepMs: 60_000 },
  { id: '6h', ms: 6 * 3_600_000, stepMs: 300_000 },
  { id: '24h', ms: 24 * 3_600_000, stepMs: 1_200_000 },
]

export function windowOf(id: WindowId): Window {
  return WINDOWS.find((window) => window.id === id) ?? (WINDOWS[1] as Window)
}

/** The last step boundary at or before `now`: a chart changes when a step ends, not each tick. */
export function windowEnd(window: Window, now: number): number {
  return Math.floor(now / window.stepMs) * window.stepMs
}

export interface SeriesRow {
  [key: string]: string | number | null
  t: string
  /** The row's moment, in milliseconds. */
  at: number
  rps: number
  ok: number
  client: number
  server: number
  /** The share of requests that fail, 0 to 1. */
  errorRate: number
  p50: number
  p95: number
  p99: number
}

const round = (value: number, digits = 0) => {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

/**
 * One service's metrics over a window, a row for each step, oldest first. `label` writes a row's
 * moment, because the clock's zone is the reader's choice and each label names one band of a
 * chart's axis.
 */
export function seriesOf(
  service: Service,
  env: EnvId,
  window: Window,
  now: number,
  effects: readonly Effect[],
  label: (t: number) => string,
): SeriesRow[] {
  const end = windowEnd(window, now)
  const rows: SeriesRow[] = []
  for (let t = end - window.ms + window.stepMs; t <= end; t += window.stepMs) {
    const sample = sampleAt(service, env, t, effects)
    const client = sample.rps * 0.014 * (1 + 0.4 * drift(`${service.id}:${env}:4xx`, t, 180_000))
    const server = sample.rps * sample.errorRate
    rows.push({
      t: label(t),
      at: t,
      rps: round(sample.rps, 1),
      ok: round(Math.max(0, sample.rps - client - server), 1),
      client: round(client, 1),
      server: round(server, 1),
      errorRate: round(sample.errorRate, 4),
      p50: round(sample.p50),
      p95: round(sample.p95),
      p99: round(sample.p99),
    })
  }
  return rows
}

export interface FleetRow {
  [key: string]: string | number | null
  t: string
}

/** Requests a second by team over a window: what the fleet's traffic is made of. */
export function fleetTraffic(
  env: EnvId,
  window: Window,
  now: number,
  effects: readonly Effect[],
  label: (t: number) => string,
): { rows: FleetRow[]; teams: string[] } {
  const teams = [...new Set(SERVICES.map((service) => service.team))]
  const end = windowEnd(window, now)
  const rows: FleetRow[] = []
  for (let t = end - window.ms + window.stepMs; t <= end; t += window.stepMs) {
    const row: FleetRow = { t: label(t) }
    for (const team of teams) row[team] = 0
    for (const service of SERVICES) {
      row[service.team] = (row[service.team] as number) + sampleAt(service, env, t, effects).rps
    }
    for (const team of teams) row[team] = round(row[team] as number)
    rows.push(row)
  }
  return { rows, teams }
}

export interface Fleet {
  rps: number
  errorRate: number
  /** The worst p95 among the critical services. */
  p95: number
  healthy: number
  total: number
}

export function fleetAt(env: EnvId, t: number, effects: readonly Effect[]): Fleet {
  let rps = 0
  let failed = 0
  let p95 = 0
  let healthy = 0
  for (const service of SERVICES) {
    const sample = sampleAt(service, env, t, effects)
    rps += sample.rps
    failed += sample.rps * sample.errorRate
    if (service.tier === 'critical') p95 = Math.max(p95, sample.p95)
    if (healthOf(service, sample) === 'healthy') healthy += 1
  }
  return { rps, errorRate: rps === 0 ? 0 : failed / rps, p95, healthy, total: SERVICES.length }
}

/** A few recent values of one measure, oldest first, for a sparkline. */
export function recent(
  read: (t: number) => number,
  now: number,
  points = 12,
  stepMs = 60_000,
): number[] {
  const end = Math.floor(now / stepMs) * stepMs
  return Array.from({ length: points }, (_, index) => read(end - (points - 1 - index) * stepMs))
}

export interface ErrorCell {
  [key: string]: string | number | null
  service: string
  hour: string
  errors: number
}

/**
 * The mean error rate of each service in each of the last `hours` hours, 0 to 1. `hourLabel`
 * writes an hour's start, because the clock's zone is the reader's choice.
 */
export function errorGrid(
  env: EnvId,
  now: number,
  effects: readonly Effect[],
  hourLabel: (t: number) => string,
  hours = 12,
): ErrorCell[] {
  const thisHour = Math.floor(now / 3_600_000) * 3_600_000
  const cells: ErrorCell[] = []
  for (const service of SERVICES) {
    for (let back = hours - 1; back >= 0; back -= 1) {
      const start = thisHour - back * 3_600_000
      let sum = 0
      let count = 0
      for (let t = start; t < start + 3_600_000 && t <= now; t += 300_000) {
        sum += sampleAt(service, env, t, effects).errorRate
        count += 1
      }
      cells.push({
        service: service.name,
        hour: hourLabel(start),
        errors: count === 0 ? 0 : round(sum / count, 4),
      })
    }
  }
  return cells
}

/**
 * A sample of request latencies in milliseconds, as a trace store would return: most near the
 * median and a long tail of slow ones. It changes every ten seconds.
 */
export function latencySample(
  service: Service,
  env: EnvId,
  now: number,
  effects: readonly Effect[],
  count = 400,
): number[] {
  const bucket = Math.floor(now / 10_000)
  const next = stream(`${service.id}:${env}:latency:${bucket}`)
  const median = sampleAt(service, env, now, effects).p50
  const values: number[] = []
  for (let index = 0; index < count; index += 1) {
    // Box–Muller: two uniform draws make one normal one.
    const normal = Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next())
    values.push(round(median * Math.exp(0.52 * normal), 1))
  }
  return values
}

export type InstanceStatus = 'healthy' | 'restarting'

export interface Instance {
  /** Its place in the service, which a restart is keyed by. */
  slot: string
  id: string
  zone: string
  status: InstanceStatus
  cpu: number
  memory: number
  startedAt: number
}

export const RESTART_MS = 20_000

export function instanceCount(service: Service, env: EnvId): number {
  if (env === 'production') return service.instances
  return env === 'staging' ? 2 : 1
}

/**
 * A service's instances in an environment. Each started when the running version was deployed,
 * or when a person last restarted it, and it takes twenty seconds to come back.
 */
export function instancesOf(
  service: Service,
  env: EnvId,
  now: number,
  effects: readonly Effect[],
  deployedAt: number,
  restarts: Readonly<Record<string, number>>,
): Instance[] {
  const sample = sampleAt(service, env, now, effects)
  return Array.from({ length: instanceCount(service, env) }, (_, index) => {
    const slot = `${service.id}:${env}:${index}`
    const restartedAt = restarts[slot] ?? 0
    const startedAt = Math.max(deployedAt, restartedAt)
    const restarting = restartedAt > 0 && now - restartedAt < RESTART_MS
    const lean = drift(`${slot}:lean`, now, 50_000)
    return {
      slot,
      id: `${service.name}-${token(`${service.id}:${env}:${deployedAt}`, 5)}-${token(`${slot}:${startedAt}`, 5)}`,
      zone: ZONES[index % ZONES.length] ?? ZONES[0],
      status: restarting ? 'restarting' : 'healthy',
      cpu: restarting ? 0 : Math.round(clamp(sample.cpu * (1 + 0.18 * lean), 1, 99)),
      memory: restarting ? 0 : Math.round(clamp(sample.memory * (1 + 0.1 * lean), 1, 99)),
      startedAt,
    }
  })
}

/** The stretches a seeded incident made its services worse for. */
export function incidentEffects(incidents: readonly Incident[]): Effect[] {
  return incidents.flatMap((incident) =>
    incident.impact === null
      ? []
      : incident.serviceIds.map((serviceId) => ({
          ...(incident.impact as NonNullable<Incident['impact']>),
          serviceId,
          env: incident.env,
          from: incident.startedAt,
          to: incident.resolvedAt ?? Infinity,
        })),
  )
}

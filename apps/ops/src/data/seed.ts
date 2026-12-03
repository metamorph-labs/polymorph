import { readDeploy, stepsOf } from '../logic/deploys'
import { between, pick, token, unit } from '../logic/random'
import { FAULTY_RELEASE, PEOPLE, RELEASE_TEMPLATES, SERVICES } from './catalog'
import type {
  AlertRule,
  AuditEvent,
  AuditSource,
  Deploy,
  EnvId,
  Incident,
  Release,
  Service,
  Token,
} from './types'

/**
 * The history Nightjar starts with, written against the moment it is first opened: six weeks of
 * releases and deploys, the past incidents, the alert rules, the tokens and the audit trail.
 * Every draw is keyed, so the same moment gives the same history.
 */

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

const AUTHORS = PEOPLE.filter((person) => person.id !== 'ci').map((person) => person.id)
const RELEASES_EACH = 8

/** The versions of `rates`, which end at the release that carries the fault. */
const RATES_VERSIONS = [
  '2.37.0',
  '2.38.0',
  '2.38.1',
  '2.39.0',
  '2.40.0',
  '2.40.1',
  '2.40.2',
  '2.40.3',
  '2.41.0',
]

function versionsOf(service: Service): string[] {
  if (service.id === 'rates') return RATES_VERSIONS
  const major = service.firstVersion[0]
  let minor = service.firstVersion[1]
  let patch = service.firstVersion[2]
  const versions = [`${major}.${minor}.${patch}`]
  for (let index = 1; index < RELEASES_EACH; index += 1) {
    if (unit(`${service.id}:bump:${index}`) < 0.55) {
      minor += 1
      patch = 0
    } else {
      patch += 1
    }
    versions.push(`${major}.${minor}.${patch}`)
  }
  return versions
}

/** A moment in working hours, `daysAgo` days before `now`. */
function workingMoment(now: number, daysAgo: number, key: string): number {
  const day = new Date(now - daysAgo * DAY)
  day.setHours(9 + between(`${key}:hour`, 0, 7), between(`${key}:minute`, 0, 59), 0, 0)
  return Math.min(day.getTime(), now - 2 * HOUR)
}

export function seedReleases(now: number): Release[] {
  const releases: Release[] = []
  for (const service of SERVICES) {
    const versions = versionsOf(service)
    versions.forEach((version, index) => {
      const key = `${service.id}:${version}`
      const faulty = service.id === 'rates' && index === versions.length - 1
      const template = faulty
        ? FAULTY_RELEASE
        : pick(`${key}:template:${index % RELEASE_TEMPLATES.length}`, RELEASE_TEMPLATES)
      // The first release is six weeks old and the last a few days, spread evenly between.
      const daysAgo = 42 - (index * 39) / (versions.length - 1) + unit(`${key}:day`) * 2
      releases.push({
        serviceId: service.id,
        version,
        commit: token(`${key}:commit`, 7).replace(/[g-z]/g, (letter) =>
          String((letter.charCodeAt(0) - 97) % 10),
        ),
        authorId: faulty ? 'devika' : pick(`${key}:author`, AUTHORS),
        message: index === 0 ? 'Baseline of the quarter' : template.message,
        builtAt: faulty ? now - 5 * HOUR : workingMoment(now, daysAgo, key),
        config: index === 0 ? [] : template.config,
        code: template.code,
      })
    })
  }
  return releases
}

function blankDeploy(
  fields: Pick<Deploy, 'serviceId' | 'env' | 'version' | 'startedAt' | 'byId'>,
): Deploy {
  return {
    id: '',
    previousVersion: null,
    strategy: 'rolling',
    bakeSeconds: 0,
    note: '',
    pausedAt: null,
    pausedMs: 0,
    failsAt: null,
    cancelledAt: null,
    rollbackOf: null,
    rolledBackBy: null,
    regression: null,
    settled: true,
    ...fields,
  }
}

export function seedDeploys(now: number, releases: readonly Release[]): Deploy[] {
  const deploys: Deploy[] = []
  for (const service of SERVICES) {
    const own = releases.filter((release) => release.serviceId === service.id)
    own.forEach((release, index) => {
      const key = `${service.id}:${release.version}`
      const first = index === 0
      const last = index === own.length - 1
      const faulty = service.id === 'rates' && last
      const rolling = service.id === 'labels' && last
      // The release before the faulty one is in production, so the rollback has a version to go to.
      const pinned =
        first || faulty || rolling || (service.id === 'rates' && index === own.length - 2)
      const toStaging = pinned || unit(`${key}:staging`) < 0.85
      const toProduction = toStaging && (pinned || unit(`${key}:production`) < 0.72)
      const fails = (env: EnvId) =>
        !pinned && unit(`${key}:${env}:fails`) < 0.07 ? between(`${key}:${env}:step`, 1, 3) : null

      deploys.push({
        ...blankDeploy({
          serviceId: service.id,
          env: 'development',
          version: release.version,
          startedAt: release.builtAt + 12 * MINUTE,
          byId: 'ci',
        }),
        failsAt: fails('development'),
      })
      if (toStaging) {
        deploys.push({
          ...blankDeploy({
            serviceId: service.id,
            env: 'staging',
            version: release.version,
            startedAt: release.builtAt + 95 * MINUTE,
            byId: 'ci',
          }),
          failsAt: fails('staging'),
        })
      }
      if (!toProduction) return
      const canary = service.tier === 'critical'
      const production = blankDeploy({
        serviceId: service.id,
        env: 'production',
        version: release.version,
        startedAt: Math.min(release.builtAt + 22 * HOUR, now - 3 * HOUR - index * MINUTE),
        byId: pick(`${key}:by`, ['imani', 'tomasz', 'leilani', 'sofia']),
      })
      production.strategy = canary ? 'canary' : 'rolling'
      production.bakeSeconds = canary ? 60 : 0
      production.failsAt = fails('production')
      production.note = release.message
      if (faulty) {
        production.startedAt = now - 26 * MINUTE
        production.byId = 'devika'
        production.regression = { errors: 0.047, latency: 1.8 }
      }
      if (rolling) {
        // The deploy a visitor finds running: a canary early in its bake.
        production.strategy = 'canary'
        production.bakeSeconds = 150
        production.startedAt = now - 32_000
        production.byId = 'tomasz'
        production.settled = false
      }
      deploys.push(production)
    })
  }

  deploys.sort((one, other) => one.startedAt - other.startedAt)
  const running: Partial<Record<string, string>> = {}
  deploys.forEach((deploy, index) => {
    deploy.id = `d-${1001 + index}`
    const slot = `${deploy.serviceId}:${deploy.env}`
    deploy.previousVersion = running[slot] ?? null
    if (deploy.failsAt === null) running[slot] = deploy.version
  })
  const oldest = deploys[0]
  if (oldest !== undefined) oldest.archived = true
  return deploys
}

interface SeededIncident {
  agoMs: number
  lastsMs: number
  title: string
  severity: Incident['severity']
  serviceIds: string[]
  commanderId: string
  impact: Incident['impact']
  updates: [afterMs: number, byId: string, status: Incident['status'], text: string][]
  review: NonNullable<Incident['review']>
}

const PAST_INCIDENTS: readonly SeededIncident[] = [
  {
    agoMs: 9 * HOUR,
    lastsMs: 47 * MINUTE,
    title: 'Webhook deliveries delayed by up to twelve minutes',
    severity: 'sev2',
    serviceIds: ['webhooks', 'notifications'],
    commanderId: 'leilani',
    impact: { errors: 0.06, latency: 2.4 },
    updates: [
      [
        0,
        'leilani',
        'investigating',
        'Delivery lag alert fired. The retry queue is growing and workers are busy but slow.',
      ],
      [
        11 * MINUTE,
        'tomasz',
        'identified',
        'One shipper’s endpoint accepts connections and never answers. Each worker waits out the full thirty-second timeout on it.',
      ],
      [
        26 * MINUTE,
        'leilani',
        'monitoring',
        'Circuit breaker opened for that endpoint by hand. Queue is draining at four thousand events a minute.',
      ],
      [
        47 * MINUTE,
        'leilani',
        'resolved',
        'Queue is empty and lag is back under two seconds. Every delayed event was delivered.',
      ],
    ],
    review: {
      summary:
        'A single unresponsive customer endpoint tied up every delivery worker, so all shippers’ webhooks queued behind it.',
      impact:
        'About 184,000 events arrived between two and twelve minutes late over 47 minutes. None were lost.',
      cause:
        'The per-endpoint circuit breaker counted failed responses, and a connection that hangs returns none. Workers are shared across shippers.',
      followUps: [
        'Count a timeout as a failure in the circuit breaker',
        'Give each shipper its own worker budget',
        'Alert on queue age, not only on queue length',
      ],
    },
  },
  {
    agoMs: 4 * DAY + 3 * HOUR,
    lastsMs: 22 * MINUTE,
    title: 'Label rendering failed for customs forms',
    severity: 'sev3',
    serviceIds: ['labels'],
    commanderId: 'tomasz',
    impact: null,
    updates: [
      [
        0,
        'tomasz',
        'investigating',
        'Shippers report a blank page for CN23 customs forms. Plain labels are fine.',
      ],
      [
        9 * MINUTE,
        'devika',
        'identified',
        'The font bundle in 3.11.0 dropped the glyphs the customs template needs. Rolling back.',
      ],
      [22 * MINUTE, 'tomasz', 'resolved', 'Rolled back to 3.10.2. Customs forms render again.'],
    ],
    review: {
      summary: 'A dependency update removed a font subset the customs form template uses.',
      impact:
        'Customs forms could not be printed for 22 minutes. About 310 international shipments waited.',
      cause: 'The render tests covered domestic labels only.',
      followUps: ['Add a customs form to the render test set', 'Pin the font bundle'],
    },
  },
  {
    agoMs: 11 * DAY + 5 * HOUR,
    lastsMs: 3 * HOUR + 10 * MINUTE,
    title: 'Tracking pages slow during the depot sort',
    severity: 'sev2',
    serviceIds: ['tracking', 'ingest'],
    commanderId: 'imani',
    impact: null,
    updates: [
      [
        0,
        'imani',
        'investigating',
        'Tracking p95 is over two seconds. Scan volume is at its nightly peak.',
      ],
      [
        34 * MINUTE,
        'bashir',
        'identified',
        'A new index build is competing with the sort’s writes on the events table.',
      ],
      [
        70 * MINUTE,
        'imani',
        'monitoring',
        'Index build paused. Latency is falling. Leaving the incident open through the end of the sort.',
      ],
      [
        3 * HOUR + 10 * MINUTE,
        'imani',
        'resolved',
        'Sort finished with p95 at 140 ms. The index build is rescheduled for Sunday.',
      ],
    ],
    review: {
      summary:
        'An online index build ran into the nightly scan peak and slowed every read of the events table.',
      impact: 'Tracking pages took two to four seconds for about seventy minutes.',
      cause: 'The migration was started by hand without checking the scan calendar.',
      followUps: [
        'Block schema migrations during the sort window',
        'Show the sort window on the deploys page',
      ],
    },
  },
  {
    agoMs: 19 * DAY + 8 * HOUR,
    lastsMs: 16 * MINUTE,
    title: 'Sign-in errors for single sign-on shippers',
    severity: 'sev1',
    serviceIds: ['auth', 'gateway'],
    commanderId: 'imani',
    impact: null,
    updates: [
      [
        0,
        'imani',
        'investigating',
        'Every SSO sign-in fails with “invalid assertion”. Password sign-in works.',
      ],
      [
        6 * MINUTE,
        'sofia',
        'identified',
        'The identity provider’s signing certificate rotated an hour early and ours is cached for a day.',
      ],
      [16 * MINUTE, 'imani', 'resolved', 'Cache flushed in all three zones. SSO sign-ins succeed.'],
    ],
    review: {
      summary: 'A cached signing certificate outlived the provider’s rotation.',
      impact: 'No SSO shipper could sign in for 16 minutes. About 2,400 sign-in attempts failed.',
      cause: 'The metadata cache has no refresh on a signature failure.',
      followUps: [
        'Refetch provider metadata on the first signature failure',
        'Cut the cache lifetime to one hour',
      ],
    },
  },
  {
    agoMs: 33 * DAY + 2 * HOUR,
    lastsMs: 58 * MINUTE,
    title: 'Invoices for March delayed',
    severity: 'sev3',
    serviceIds: ['billing', 'scheduler'],
    commanderId: 'tomasz',
    impact: null,
    updates: [
      [
        0,
        'tomasz',
        'investigating',
        'The invoice run stopped at shipper 4,112 of 9,870 and has not moved in forty minutes.',
      ],
      [
        25 * MINUTE,
        'bashir',
        'identified',
        'One shipper has 1.9 million line items and the run holds them all in memory. The job was killed and restarted in a loop.',
      ],
      [
        58 * MINUTE,
        'tomasz',
        'resolved',
        'Run restarted with a larger memory limit and finished. Invoices went out two hours late.',
      ],
    ],
    review: {
      summary:
        'The monthly invoice run ran out of memory on the largest shipper and restarted without making progress.',
      impact: 'March invoices reached shippers two hours later than promised.',
      cause: 'The run loads a shipper’s line items in one query.',
      followUps: ['Stream line items in pages', 'Alert when a scheduled job restarts twice'],
    },
  },
]

export function seedIncidents(now: number): Incident[] {
  return PAST_INCIDENTS.map((seeded, index) => {
    const startedAt = now - seeded.agoMs
    const id = `INC-${141 - index}`
    return {
      id,
      title: seeded.title,
      severity: seeded.severity,
      env: 'production',
      serviceIds: seeded.serviceIds,
      commanderId: seeded.commanderId,
      startedAt,
      resolvedAt: startedAt + seeded.lastsMs,
      status: 'resolved',
      updates: seeded.updates.map(([after, byId, status, text], at) => ({
        id: `${id}-u${at + 1}`,
        at: startedAt + after,
        byId,
        status,
        text,
      })),
      review: seeded.review,
      impact: seeded.impact,
    }
  })
}

export function seedRules(): AlertRule[] {
  const rule = (
    id: string,
    name: string,
    serviceId: string,
    metric: AlertRule['metric'],
    comparison: AlertRule['comparison'],
    threshold: number,
    forSeconds: number,
    severity: AlertRule['severity'],
    description: string,
    more: Partial<AlertRule> = {},
  ): AlertRule => ({
    id,
    name,
    serviceId,
    env: 'production',
    metric,
    comparison,
    threshold,
    forSeconds,
    severity,
    channels: severity === 'page' ? ['pager', 'chat'] : ['chat'],
    description,
    enabled: true,
    mutedUntil: null,
    ...more,
  })
  return [
    rule(
      'r-1',
      'Rates error rate',
      'rates',
      'errorRate',
      'above',
      2,
      120,
      'page',
      'Quotes are failing for shippers at checkout. Check the last deploy first.',
    ),
    rule(
      'r-2',
      'Gateway error rate',
      'gateway',
      'errorRate',
      'above',
      1,
      120,
      'page',
      'Every public request passes through the gateway. Page at once.',
    ),
    rule(
      'r-3',
      'Gateway latency',
      'gateway',
      'p95',
      'above',
      120,
      300,
      'page',
      'The gateway adds this to every request.',
    ),
    rule(
      'r-4',
      'Tracking latency',
      'tracking',
      'p95',
      'above',
      400,
      300,
      'page',
      'Tracking pages feel slow past 400 ms.',
    ),
    rule(
      'r-5',
      'Auth error rate',
      'auth',
      'errorRate',
      'above',
      1.5,
      180,
      'page',
      'Sign-ins are failing.',
    ),
    rule(
      'r-6',
      'Scan ingest stalled',
      'ingest',
      'rps',
      'below',
      200,
      300,
      'page',
      'Depots always send scans. A quiet queue means the consumer has stopped.',
    ),
    rule(
      'r-7',
      'Webhooks error rate',
      'webhooks',
      'errorRate',
      'above',
      4,
      600,
      'ticket',
      'Some failures are the shippers’ own endpoints. Four percent for ten minutes is ours.',
    ),
    rule(
      'r-8',
      'Labels CPU',
      'labels',
      'cpu',
      'above',
      85,
      600,
      'ticket',
      'Rendering is CPU-bound. Scale out before the queue builds.',
      { channels: ['chat', 'email'] },
    ),
    rule(
      'r-9',
      'Scheduler error rate',
      'scheduler',
      'errorRate',
      'above',
      5,
      900,
      'ticket',
      'A nightly job is failing.',
      { enabled: false },
    ),
  ]
}

export function secretFor(key: string): { prefix: string; secret: string } {
  const body = token(key, 36)
  return { prefix: `nj_${body.slice(0, 6)}`, secret: `nj_${body}` }
}

export function seedTokens(now: number): Token[] {
  const make = (
    id: string,
    name: string,
    scopes: string[],
    createdById: string,
    createdDaysAgo: number,
    lastUsedAgoMs: number | null,
    expiresInDays: number | null,
  ): Token => ({
    id,
    name,
    ...secretFor(`seed:${id}`),
    scopes,
    createdById,
    createdAt: now - createdDaysAgo * DAY,
    lastUsedAt: lastUsedAgoMs === null ? null : now - lastUsedAgoMs,
    expiresAt: expiresInDays === null ? null : now + expiresInDays * DAY,
  })
  return [
    make('t-1', 'Release robot', ['deploys:write', 'deploys:read'], 'tomasz', 212, 32_000, 153),
    make(
      't-2',
      'Wallboard, read only',
      ['metrics:read', 'deploys:read'],
      'imani',
      96,
      4 * MINUTE,
      null,
    ),
    make(
      't-3',
      'On-call chat bot',
      ['incidents:write', 'metrics:read'],
      'leilani',
      61,
      9 * HOUR,
      29,
    ),
    make('t-4', 'Terraform', ['alerts:write'], 'sofia', 140, 6 * DAY, 6),
    make('t-5', 'Bashir’s laptop', ['metrics:read'], 'bashir', 18, null, 72),
  ]
}

const SERVICE_NAME = Object.fromEntries(SERVICES.map((service) => [service.id, service.name]))

const MISC: readonly [action: string, target: string, href: string | null, source: AuditSource][] =
  [
    ['session.started', 'Nightjar console', null, 'console'],
    ['token.used', 'Release robot', '/access', 'api'],
    ['rule.updated', 'Tracking latency', '/alerts/r-4', 'console'],
    ['rule.muted', 'Labels CPU', '/alerts/r-8', 'console'],
    ['instance.restarted', 'tracking-6f8d9-k2m4x', '/services/tracking', 'console'],
    ['token.created', 'Bashir’s laptop', '/access', 'console'],
    ['config.viewed', 'billing production', '/services/billing', 'cli'],
    ['session.started', 'Nightjar command line', null, 'cli'],
  ]

export function seedAudit(
  now: number,
  deploys: readonly Deploy[],
  incidents: readonly Incident[],
): AuditEvent[] {
  const events: Omit<AuditEvent, 'id'>[] = []
  const ip = (key: string) =>
    `10.${between(`${key}:a`, 12, 40)}.${between(`${key}:b`, 0, 255)}.${between(`${key}:c`, 2, 250)}`

  for (const deploy of deploys) {
    if (deploy.env === 'development') continue
    const reading = readDeploy(deploy, now)
    const target = `${SERVICE_NAME[deploy.serviceId] ?? deploy.serviceId} ${deploy.version} to ${deploy.env}`
    const source: AuditSource = deploy.byId === 'ci' ? 'api' : 'console'
    events.push({
      at: deploy.startedAt,
      actorId: deploy.byId,
      action: 'deploy.started',
      target,
      href: `/deploys/${deploy.id}`,
      source,
      ip: ip(deploy.id),
      detail: {
        deploy: deploy.id,
        service: deploy.serviceId,
        environment: deploy.env,
        version: deploy.version,
        strategy: deploy.strategy,
        steps: stepsOf(deploy.strategy, deploy.bakeSeconds).length,
      },
    })
    if (reading.status === 'failed' && reading.endedAt !== null) {
      events.push({
        at: reading.endedAt,
        actorId: 'ci',
        action: 'deploy.failed',
        target,
        href: `/deploys/${deploy.id}`,
        source: 'api',
        ip: ip(`${deploy.id}:end`),
        detail: { deploy: deploy.id, step: reading.stepIndex + 1, rolledBack: true },
      })
    }
  }

  for (const incident of incidents) {
    for (const update of incident.updates) {
      const first = update === incident.updates[0]
      events.push({
        at: update.at,
        actorId: update.byId,
        action: first
          ? 'incident.declared'
          : update.status === 'resolved'
            ? 'incident.resolved'
            : 'incident.updated',
        target: `${incident.id} ${incident.title}`,
        href: `/incidents/${incident.id}`,
        source: 'console',
        ip: ip(update.id),
        detail: { incident: incident.id, severity: incident.severity, status: update.status },
      })
    }
  }

  for (let index = 0; index < 90; index += 1) {
    const key = `misc:${index}`
    const [action, target, href, source] = pick(key, MISC)
    events.push({
      at: now - between(`${key}:at`, 20 * MINUTE, 41 * DAY),
      actorId: action === 'token.used' ? 'ci' : pick(`${key}:actor`, AUTHORS),
      action,
      target,
      href,
      source,
      ip: ip(key),
      detail: {
        client:
          source === 'cli'
            ? 'nightjar-cli/1.14.2'
            : source === 'api'
              ? 'release-robot/3.2'
              : 'console',
      },
    })
  }

  events.sort((one, other) => other.at - one.at)
  const count = events.length
  return events.map((event, index) => ({ ...event, id: `e-${5000 + count - index}` }))
}

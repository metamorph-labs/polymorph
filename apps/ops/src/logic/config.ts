import type { EnvId, Release, Service } from '../data/types'
import { between } from './random'
import { instanceCount } from './metrics'

/**
 * A service's configuration at a version: what it started the quarter with, then every release's
 * change up to that version, in order. Two versions' configurations differ by exactly the changes
 * of the releases between them.
 */

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
export type Config = { [key: string]: Json }

function baseConfig(service: Service, env: EnvId): Config {
  const replicas = instanceCount(service, env)
  return {
    service: service.name,
    environment: env,
    version: '',
    image: '',
    baseImage: 'distroless/base:2026.01',
    replicas,
    resources: {
      cpu: service.tier === 'critical' ? '1000m' : '500m',
      memory: '512Mi',
    },
    autoscaling: {
      minReplicas: replicas,
      maxReplicas: env === 'production' ? replicas * 2 : replicas,
      targetCpuPercent: 70,
    },
    env: {
      REGION: 'eu-west-1',
      LOG_LEVEL: env === 'development' ? 'debug' : 'info',
      LOG_FORMAT: 'text',
      DB_POOL_SIZE: 20,
      UPSTREAM_TIMEOUT_MS: 5000,
      UPSTREAM_RETRIES: 0,
      SHUTDOWN_GRACE_SECONDS: 5,
    },
    featureFlags: {
      addressParserV2: false,
    },
    limits: {
      requestsPerMinute: 600 + between(`${service.id}:rpm`, 0, 6) * 50,
      maxBodyBytes: 4194304,
    },
    healthCheck: { path: '/healthz', intervalSeconds: 10, timeoutSeconds: 2 },
    secrets: [
      'DATABASE_URL',
      'SIGNING_KEY',
      `${service.name.toUpperCase().replace(/-/g, '_')}_API_KEY`,
    ],
  }
}

function setAt(config: Config, path: readonly string[], value: Json): void {
  let target = config
  path.slice(0, -1).forEach((key) => {
    const next = target[key]
    if (typeof next !== 'object' || next === null || Array.isArray(next)) target[key] = {}
    target = target[key] as Config
  })
  const last = path[path.length - 1]
  if (last !== undefined) target[last] = value
}

/**
 * The configuration of `version`. `releases` are the service's own, oldest first. A version the
 * service never released reads as its first.
 */
export function configAt(
  service: Service,
  env: EnvId,
  releases: readonly Release[],
  version: string,
): Config {
  const config = baseConfig(service, env)
  const upTo = Math.max(
    0,
    releases.findIndex((release) => release.version === version),
  )
  for (const release of releases.slice(0, upTo + 1)) {
    for (const change of release.config) {
      // Production's replica count is its own: a release's scale change applies there only.
      if (change.path[0] === 'replicas' && env !== 'production') continue
      setAt(config, change.path, change.value)
    }
  }
  const at = releases[upTo]?.version ?? version
  config.version = at
  config.image = `registry.parcelwise.example/${service.name}:${at}`
  return config
}

export const configText = (config: Config) => JSON.stringify(config, null, 2)

/** The releases after `from` up to and including `to`, oldest first, whichever is the newer. */
export function releasesBetween(releases: readonly Release[], from: string, to: string): Release[] {
  const one = releases.findIndex((release) => release.version === from)
  const other = releases.findIndex((release) => release.version === to)
  if (one < 0 || other < 0) return []
  return releases.slice(Math.min(one, other) + 1, Math.max(one, other) + 1)
}

/**
 * The code two versions differ by, as one text for each side: every release between them, each
 * under its file's name. When `from` is the newer version the sides swap, so the diff reads as
 * what going back would undo.
 */
export function codeBetween(
  releases: readonly Release[],
  from: string,
  to: string,
): { before: string; after: string } {
  const between = releasesBetween(releases, from, to)
  const forward =
    releases.findIndex((release) => release.version === from) <=
    releases.findIndex((release) => release.version === to)
  const side = (pick: 'before' | 'after') =>
    between.map((release) => `// ${release.code.file}\n${release.code[pick]}`).join('\n\n')
  return forward
    ? { before: side('before'), after: side('after') }
    : { before: side('after'), after: side('before') }
}
